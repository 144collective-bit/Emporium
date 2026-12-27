/*
 * Multiplayer (beta): the Online pill in walk mode, and everything that
 * happens while you're connected.
 *
 * - Sends your controls to the game server ~20 times a second while walking
 *   (position, facing, speed, flags, and the shot ray).
 * - Draws everyone else (remote.ts), hands combat over to the server
 *   (combat.setNet) and shows your server profile in the Profile panel.
 * - Emote wheel and fixed phrases (T, or the Emote pill), player list with
 *   mute, a short toast when people join or leave.
 * - The city's Online / Offline switch (online.ts) decides: while it's on
 *   Online you're connected whenever you walk (stop walking and you leave;
 *   walk again and you rejoin). Go online / Leave in the Online panel flip
 *   the same switch.
 *
 * Only built when the site has a server address (PUBLIC_GAME_SERVER).
 */
import * as THREE from 'three';
import { joinScreen } from './joinscreen';
import { createNetClient, type NetState } from '../net/client';
import { RANKS } from '../net/profile-data';
import { EMOTES, PHRASES } from '../net/chat';
import { FLAG, INPUT_HZ, modeBits, moveOk, sameVehicle, v3, type Mode, type OwnProfile, type ServerMsg, type Vehicle } from '../net/protocol';
import type { Combat } from './combat';
import type { ProfileUI } from './profile-ui';
import { createRemotes, type Motion } from './remote';

const r4 = (n: number) => Math.round(n * 10000) / 10000;

interface Walker {
  readonly active: boolean;
  /** The motion capture and its animator, once walking has them (the animation revamp's Phase 5: other players move on it too) */
  readonly motion: Motion | null;
  /** In a vehicle: its place (an aircraft's height too), its heading as a facing (protocol.ts `vehFace()`), an aircraft's gear */
  netState(): { pos: THREE.Vector3; face: number; pitch: number; speed: number; air: boolean; run: boolean; aim: boolean; mode: Mode; gear: boolean };
  /** What he's in, for the others to draw (null on foot) */
  netVehicle(): Vehicle | null;
  fix(x: number, y: number, z: number): void;
  playEmote(id: string): void;
}

export interface MultiplayerDeps {
  url: string;
  root: HTMLElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  walk: Walker;
  combat: Combat;
  profile: ProfileUI;
  /** The Online / Offline switch is on Online */
  enabled: boolean;
  /** Go online / Leave pressed: flip the city's switch (online.ts) */
  setSwitch(online: boolean): void;
  /** Connection, room or player count changed (the switch's status) */
  changed(s: { state: NetState; room: string; players: number }): void;
  /** Logged in with a wallet (account.ts): its session token, sent when joining so the wallet's profile opens */
  account: { readonly token: string | null; subscribe(f: () => void): void; profileChanged(p: OwnProfile): void; refresh(): Promise<unknown> };
}

export function createMultiplayer(d: MultiplayerDeps) {
  const { root, camera, walk, combat, profile } = d;
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const panel = $<HTMLDetailsElement>('[data-mp]');
  const dot = $('[data-mp-dot]');
  const label = $('[data-mp-label]');
  const status = $('[data-mp-status]');
  const pingEl = $('[data-mp-ping]');
  const joinBtn = $<HTMLButtonElement>('[data-mp-join]');
  const list = $('[data-mp-list]');
  const emotes = $<HTMLDetailsElement>('[data-emotes]');
  const toastEl = $('[data-mp-toast]');
  panel.hidden = false;

  const net = createNetClient(d.url, () => d.account.token);
  const remotes = createRemotes(d.scene, camera, $('[data-mp-tags]'), () => walk.motion);
  let myId = 0;
  let room = '';
  let sendAcc = 0;
  /** The city's switch is on Online: connected whenever walking */
  let enabled = d.enabled;
  const dir = new THREE.Vector3();
  /** Where we were last sent from, and when (ms): a move further than the way we're going allows is a jump */
  const sent = { x: 0, z: 0, at: 0 };
  /** What we last told the room we're in (undefined: not told yet in this city) */
  let sentVeh: Vehicle | null | undefined;
  const online = () => net.state === 'online' && myId > 0;
  const changed = () => d.changed({ state: net.state, room: online() ? room : '', players: online() ? remotes.list().length + 1 : 0 });

  /* ----- Little UI helpers ----- */
  /** Names already reported this visit */
  const reported = new Set<string>();
  let toastTimer = 0;
  function toast(text: string) {
    toastEl.textContent = text;
    toastEl.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => (toastEl.hidden = true), 2600);
  }

  function paintList() {
    const people = remotes.list();
    list.replaceChildren(
      ...people.map((p) => {
        const li = document.createElement('li');
        const rank = RANKS.find((k) => k.id === p.rank) ?? RANKS[0];
        li.innerHTML = '<span class="mp-who"><b></b><span class="mp-rank"></span></span><button type="button" class="mp-mute"></button>';
        li.querySelector('b')!.textContent = p.name;
        const badge = li.querySelector<HTMLElement>('.mp-rank')!;
        badge.textContent = rank.name;
        badge.dataset.rank = rank.id;
        const mute = li.querySelector<HTMLButtonElement>('.mp-mute')!;
        mute.textContent = p.muted ? 'Unmute' : 'Mute';
        mute.setAttribute('aria-pressed', String(p.muted));
        mute.addEventListener('click', () => {
          remotes.mute(p.id, !p.muted);
          paintList();
        });
        // A name its player typed can be reported (docs/deeds-plan.md "Screen names"); a made-up one can't be bad
        if (p.typed) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'mp-mute';
          b.disabled = reported.has(p.name);
          b.textContent = b.disabled ? 'Reported' : 'Report';
          b.setAttribute('aria-label', `${b.textContent} name: ${p.name}`);
          b.addEventListener('click', () => {
            reported.add(p.name);
            net.send({ t: 'report', id: p.id });
            paintList();
          });
          li.append(b);
        }
        return li;
      })
    );
    if (online()) {
      label.textContent = `${room} · ${people.length + 1}`;
      status.textContent = people.length ? `${room} · ${people.length} other ${people.length === 1 ? 'Degen' : 'Degens'}` : `${room} · nobody else yet`;
    }
    changed();
  }

  function paintState(s: NetState, detail?: string) {
    dot.dataset.state = s;
    root.classList.toggle('is-online', s === 'online');
    emotes.hidden = s !== 'online';
    if (s !== 'online') emotes.open = false;
    joinBtn.textContent = s === 'off' || s === 'full' || s === 'error' ? 'Go online' : 'Leave';
    if (s === 'online') return paintList();
    label.textContent = s === 'connecting' || s === 'retrying' ? 'Joining…' : 'Go online';
    status.textContent =
      s === 'connecting'
        ? 'Finding a city…'
        : s === 'retrying'
          ? 'Connection lost · retrying…'
          : s === 'full'
            ? 'Every city is full · try soon'
            : s === 'error'
              ? (detail ?? 'Something went wrong')
              : 'Walk with other Degens · no typing';
    changed();
  }

  function goOffline() {
    myId = 0;
    remotes.clear();
    combat.setNet(null);
    profile.setOnline(null);
  }

  /* ----- From the server ----- */
  net.onState((s, detail) => {
    if (s !== 'online') goOffline();
    // (logged out from another device: the card finds out too)
    if (s === 'error' && d.account.token) d.account.refresh();
    paintState(s, detail);
  });
  net.onMessage((m: ServerMsg) => {
    switch (m.t) {
      case 'welcome':
        myId = m.you;
        sentVeh = undefined;
        room = m.room;
        remotes.clear();
        for (const p of m.players) remotes.add(p);
        combat.setNet({ send: (msg) => net.send(msg) }, (skin) => net.send({ t: 'skin', skin }));
        combat.setNetProfile(m.profile);
        profile.setOnline(m.profile);
        d.account.profileChanged(m.profile);
        paintState('online');
        toast(`Welcome, ${m.profile.name}`);
        break;
      case 'join':
        remotes.add(m.p);
        paintList();
        toast(`${m.p.name} joined`);
        break;
      case 'leave': {
        const who = remotes.list().find((p) => p.id === m.id);
        remotes.remove(m.id);
        paintList();
        if (who) toast(`${who.name} left`);
        break;
      }
      case 'info':
        remotes.setInfo(m.p);
        paintList();
        break;
      case 'you':
        combat.setNetProfile(m.profile);
        profile.setOnline(m.profile);
        d.account.profileChanged(m.profile);
        break;
      case 'snap':
        remotes.snapshot(m.pt, m.p.filter((r) => r[0] !== myId));
        combat.netSnap(m.pt, m.tg, m.me);
        break;
      case 'ev':
        combat.netEvents(m.e, myId, (id, out) => remotes.muzzle(id, out));
        break;
      case 'emote':
        remotes.emote(m.id, m.e);
        break;
      case 'say':
        remotes.say(m.id, m.i);
        break;
      case 'fix':
        walk.fix(...m.p);
        break;
    }
  });
  profile.onLookChange((look) => online() && net.send({ t: 'look', look }));
  profile.onRename(() => online() && net.send({ t: 'rename' }));

  /* ----- Buttons ----- */
  const connect = () => net.connect({ total: Math.floor(combat.lifetime), skin: combat.skin });
  const idle = () => net.state === 'off' || net.state === 'full' || net.state === 'error';
  // Logged in or out while in a city: rejoin, so the right profile (wallet or guest) opens
  let token = d.account.token;
  d.account.subscribe(() => {
    if (d.account.token === token) return;
    token = d.account.token;
    if (idle()) return;
    net.disconnect();
    if (enabled && walk.active) connect();
  });
  joinBtn.addEventListener('click', () => {
    if (!idle()) d.setSwitch(false);
    else if (!enabled) d.setSwitch(true);
    // Already Online but the last try failed (a full city, an error): try again
    else connect();
  });
  // Emotes and phrases
  const emoteGrid = $('[data-emote-grid]');
  const phraseGrid = $('[data-phrase-grid]');
  for (const e of EMOTES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'emote-btn';
    b.innerHTML = `<span aria-hidden="true">${e.icon}</span>${e.label}`;
    b.addEventListener('click', () => emote(e.id));
    emoteGrid.append(b);
  }
  PHRASES.forEach((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'phrase-btn';
    b.textContent = p;
    b.addEventListener('click', () => say(i));
    phraseGrid.append(b);
  });
  let chatAt = 0;
  const ready = () => {
    const now = performance.now();
    if (now - chatAt < 1200) return false;
    chatAt = now;
    return true;
  };
  function emote(id: (typeof EMOTES)[number]['id']) {
    if (!online() || !ready()) return;
    net.send({ t: 'emote', e: id });
    walk.playEmote(id);
    toast(`You: ${EMOTES.find((e) => e.id === id)!.icon}`);
    emotes.open = false;
  }
  function say(i: number) {
    if (!online() || !ready()) return;
    net.send({ t: 'say', i });
    toast(`You: ${PHRASES[i]}`);
    emotes.open = false;
  }
  document.addEventListener('keydown', (e) => {
    if (!walk.active || !online() || e.repeat || (e.target as HTMLElement).matches?.('input, select, textarea')) return;
    if (e.code === 'KeyT') {
      emotes.open = !emotes.open;
      if (emotes.open && document.pointerLockElement) document.exitPointerLock();
    } else if (emotes.open && !emotes.closest('[data-hub-emotes]') && /^Digit[1-4]$/.test(e.code)) emote(EMOTES[Number(e.code.slice(5)) - 1].id);
  });

  /* ----- Every frame ----- */
  return {
    /** The other players (for the headless checks: `?fps` puts the city on the page) */
    get remotes() {
      return remotes;
    },
    /** Multiplayer picked on the title screen: into a city before he's in the game, behind the loading screen
     * (joinscreen.ts). False if the visitor goes back; the switch is left as it was then */
    async join(start: HTMLElement) {
      const joined = await joinScreen(start, d.url, net, connect);
      if (joined) d.setSwitch(true);
      return joined;
    },
    /** Walking started or stopped: connected only while walking with the switch on Online */
    walkChanged(walking: boolean) {
      if (walking && enabled && idle()) connect();
      else if (!walking && net.state !== 'off') net.disconnect();
    },
    /** A new player name through the room (everyone sees it); false when not in a city */
    rename() {
      if (!online()) return false;
      net.send({ t: 'rename' });
      return true;
    },
    /** The Online / Offline switch moved */
    setEnabled(on: boolean) {
      enabled = on;
      if (on && walk.active && idle()) connect();
      else if (!on && net.state !== 'off') net.disconnect();
    },
    update(dt: number, t: number) {
      remotes.update(dt, t);
      if (!online()) return;
      if (net.ping) pingEl.textContent = `${net.ping} ms`;
      if (!walk.active) return;
      sendAcc += dt;
      if (sendAcc < 1 / INPUT_HZ) return;
      sendAcc = 0;
      const s = walk.netState();
      // Got in or out of something: the room tells everyone what to draw us in
      const veh = walk.netVehicle();
      if (sentVeh === undefined || !sameVehicle(veh, sentVeh)) {
        sentVeh = veh;
        net.send({ t: 'veh', v: veh });
      }
      camera.getWorldDirection(dir);
      // Fast travel, the end of a ride or a race, a reset: say it's a jump, or the server puts us back
      const now = performance.now();
      const mode = modeBits(s.mode);
      const warp = sent.at > 0 && !moveOk(sent, s.pos, (now - sent.at) / 1000, mode);
      sent.x = s.pos.x;
      sent.z = s.pos.z;
      sent.at = now;
      const fl =
        mode |
        (warp ? FLAG.warp : 0) |
        (combat.armed ? FLAG.armed : 0) |
        (s.aim ? FLAG.aim : 0) |
        (combat.takePull() && combat.armed ? FLAG.fire : 0) |
        (s.run ? FLAG.run : 0) |
        (s.air ? FLAG.air : 0) |
        (s.gear ? FLAG.gear : 0) |
        (combat.reloading > 0 ? FLAG.reload : 0) |
        (combat.assisted ? FLAG.assist : 0);
      net.send({
        t: 'in',
        p: v3(s.pos),
        f: Math.round(s.face * 100) / 100,
        k: Math.round(s.pitch * 100) / 100,
        s: Math.round(s.speed * 100) / 100,
        fl,
        o: v3(camera.position),
        // Finer than positions: 0.01 off would turn a scoped hit at 40 m into a miss
        d: [r4(dir.x), r4(dir.y), r4(dir.z)],
        pt: Math.round(combat.poseNow * 1000) / 1000,
      });
    },
  };
}

export type Multiplayer = ReturnType<typeof createMultiplayer>;
