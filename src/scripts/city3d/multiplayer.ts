/*
 * Multiplayer (beta): the Online pill in walk mode, and everything that
 * happens while you're connected.
 *
 * - Sends your controls to the game server ~20 times a second while walking
 *   (position, facing, speed, flags, and the shot ray).
 * - Draws everyone else (remote.ts), hands combat over to the server
 *   (combat.setNet) and shows your server profile in the Profile panel.
 * - PvP everywhere (pvp-view.ts): health, deaths and coming back, the kill feed
 *   and the blood; each message says when the others were drawn, so the server
 *   takes a shot at them where they were on this screen.
 * - Emote wheel and fixed phrases (T, or the Emote pill), player list with
 *   mute, a short toast when people join or leave.
 * - The city's Online / Offline switch (online.ts) decides: while it's on
 *   Online you're connected whenever you walk (stop walking and you leave;
 *   walk again and you rejoin). Go online / Leave in the Online panel flip
 *   the same switch.
 * - It takes a wallet log-in: the way in asks for one, and so does Rejoin.
 *   Turned away (a ban, a log-in that has ended) while walking, you stay where
 *   you are, alone, and it says why.
 *
 * - Invite friends (net/invite.ts): a link to the city you're in, shared or
 *   copied. Opened with one, or a connection that drops: that city again, if
 *   it has room.
 *
 * Only built when the site has a server address (PUBLIC_GAME_SERVER).
 */
import * as THREE from 'three';
import { joinScreen } from './joinscreen';
import { createNetClient, LOG_IN, type NetState } from '../net/client';
import { inviteLink, invitedTo, missedLine, numberOf } from '../net/invite';
import type { Heard } from './finish';
import { FULL_AGAIN, lostNote, SOLO } from '../net/solo';
import { RANKS } from '../net/profile-data';
import { EMOTES, PHRASES } from '../net/chat';
import { coverFrom } from './cover';
import { bodies } from './life';
import { loadBike } from './mybike';
import { loadCar } from './mycar';
import { loadPlane } from './myplane';
import { parkedBy } from './remoteveh';
import { CAR_PAINTS, type PaintId } from './vehicleids';
import { FLAG, OLD_PAGE, INPUT_HZ, ROOM_SIZE, cm, modeBits, sameVehicle, v3, type Mode, type Parked, type ServerMsg, type Vehicle } from '../net/protocol';
import type { Combat, Sfx } from './combat';
import type { ProfileUI } from './profile-ui';
import { createRemotes, type Motion } from './remote';
import { homeInside, isJump } from './deeddoors';
import { createBoardsUi } from './boards-ui';
import { PVP } from './pvp-sim';
import { createPvpView } from './pvp-view';
import type { DeathCam } from './deathcam';
import type { Pose } from './skeleton';
import type { OnlineSwitch } from './online';
import { myNumber, myStart } from './trenchstart';
import type { Account } from './account';
import type { AccountHooks, AccountUI } from './account-ui';

const r4 = (n: number) => Math.round(n * 10000) / 10000;

/** One of our own on the road (drive.ts) */
interface Own {
  kind: 'car' | 'bike' | 'kart';
  model: string;
  /** One of the air base's, out on a joyride: its paint's its own, not the garage's (airbaseloans.ts) */
  loan?: { paint: string; camo?: PaintId };
}

interface Walker {
  readonly active: boolean;
  /** The motion capture and its animator, once walking has them (the animation revamp's Phase 5: other players move on it too) */
  readonly motion: Motion | null;
  /** In a vehicle: its place (an aircraft's height too), its heading as a facing (protocol.ts `vehFace()`), an aircraft's gear */
  netState(): { pos: THREE.Vector3; face: number; pitch: number; speed: number; air: boolean; run: boolean; aim: boolean; mode: Mode; gear: boolean; low: boolean };
  /** What he's in, for the others to draw (null on foot) */
  /** Our own vehicles (drive.ts): the one we're in, and those left parked in the city */
  own: { readonly vehicle: Own | null; readonly left: (Own & { y: number; state: { x: number; z: number; yaw: number } })[] };
  myKart(): { model: string; paint: PaintId };
  /** Something of the other players' in our way on foot */
  others: (x: number, z: number, pad: number, from: { x: number; y: number; z: number }) => boolean;
  fix(x: number, y: number, z: number): void;
  playEmote(id: string): void;
  readonly position: THREE.Vector3;
  readonly facing: number;
  groundAt(x: number, z: number, y: number): number;
  rayWorld(from: THREE.Vector3, dir: THREE.Vector3, max: number): number;
  /** Killed: out of whatever he's in, and the camera on where he fell; and back on his feet at a place */
  die(cam: DeathCam): void;
  rise(at: { x: number; z: number; yaw: number }): void;
  /** Something more of his upper body, over the rest: a grenade's throw */
  layer: (P: Pose, dt: number) => boolean;
}

export interface MultiplayerDeps {
  /** The game server's address */
  server: string;
  root: HTMLElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** The phone tier: less blood */
  low: boolean;
  sfx(kind: Sfx, gain?: number, from?: Heard): void;
  walk: Walker;
  combat: Combat;
  profile: ProfileUI;
  /** The Online / Offline switch (online.ts): connected while it's on, its status painted */
  online: OnlineSwitch;
  /** Logging in with a wallet (walletstart.ts): the player's online profile, its session token sent when joining so it opens; its card's hooks are filled in here */
  wallet: { account: Account; hooks: AccountHooks; ui: AccountUI };
  /** The wallet's card has opened */
  opened(): void;
}

export function createMultiplayer(d: MultiplayerDeps) {
  const { root, camera, walk, combat, profile } = d;
  const { account, hooks, ui: accountUI } = d.wallet;
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const panel = $<HTMLDetailsElement>('[data-mp]');
  const dot = $('[data-mp-dot]');
  const label = $('[data-mp-label]');
  const status = $('[data-mp-status]');
  const pingEl = $('[data-mp-ping]');
  const joinBtn = $<HTMLButtonElement>('[data-mp-join]');
  const inviteBtn = $<HTMLButtonElement>('[data-mp-invite]');
  const list = $('[data-mp-list]');
  const emotes = $<HTMLDetailsElement>('[data-emotes]');
  const toastEl = $('[data-mp-toast]');
  panel.hidden = false;

  /** The city to ask for: a friend's link's till he's in one, then the one he was last in */
  let city = invitedTo(window.location?.search ?? '');
  let invited = city !== null;
  /** What a friend's link couldn't do, said once he's out from behind the title screen */
  let missed: string | null = null;
  const net = createNetClient(d.server, () => account.token, () => city, () => (d.walk.active ? undefined : myNumber()));
  /** The start the server gave him, if it did */
  let given: number | undefined;
  const boards = createBoardsUi(list, (b) => net.send({ t: 'board', b }));
  const remotes = createRemotes(d.scene, camera, $('[data-mp-tags]'), () => walk.motion, (gain, from) => pvp.dead || d.sfx('step', gain, from));
  const pvp = createPvpView({
    root,
    scene: d.scene,
    camera,
    low: d.low,
    sfx: d.sfx,
    walk,
    combat,
    groundAt: walk.groundAt,
    rayWorld: walk.rayWorld,
    other: (id) => remotes.who(id),
    fell: (id) => remotes.fell(id),
    back: (id) => remotes.back(id),
    toss: (id) => remotes.toss(id),
    throwIt: () => throwNade(),
    parked: () => parked(),
    hold: (id, on) => remotes.hold(id, on),
    near: (ok) => remotes.near(ok),
    finishIt: () => void snapNeck(),
  });
  const foes = {
    // (the camera's behind him: nobody nearer to it than he is)
    hit: (from: THREE.Vector3, dir: THREE.Vector3, max: number) => remotes.hit(from, dir, max, Math.max(0, (walk.position.x - from.x) * dir.x + (walk.position.y + 0.55 - from.y) * dir.y + (walk.position.z - from.z) * dir.z)),
    aims: () => remotes.aims(),
    cover: (from: THREE.Vector3, dir: THREE.Vector3, max: number) => coverFrom(walk.position, from, dir, max, parked()),
  };
  let myId = 0;
  /** When we last fired, hit out or were hurt (ms): the homes' office is shut to anybody in a fight (pvp-sim.ts `mayHide()`) */
  let fought = -1e9;
  let room = '';
  let sendAcc = 0;
  // Whether this city has been told where he is yet
  let placed = false;
  /** The city's switch is on Online: connected whenever walking */
  let enabled = d.online.on;
  /** The log-in the connection was opened with */
  let token: string | null = null;
  const dir = new THREE.Vector3();
  /** Where we were last sent from, and when (ms): a move further than the way we're going allows, or through a home's door, is a jump (deeddoors.ts) */
  const sent = { x: 0, y: 0, z: 0, at: 0 };
  /** What we last told the room we're in (undefined: not told yet in this city) */
  /** Where one of our own stands, to the centimetre, as the room hears of it */
  const leftAt = (q: (typeof walk.own.left)[number]) => ({ k: q.kind, id: q.model, at: [q.state.x, q.y, q.state.z, q.state.yaw].map(cm) as Parked['at'] });
  /** Everybody's parked cars, and his own */
  const parked = () => [...remotes.parked(), ...walk.own.left.map(leftAt)];
  /** One of our own as the room hears of it: its model and the paint on it, and a car's camouflage */
  const owned = (v: Own): Vehicle & { k: Own['kind'] } => {
    const is = { k: v.kind, id: v.model };
    // (the base's own green isn't the garage's: the nearest it has)
    if (v.loan) return { ...is, p: CAR_PAINTS.find((p) => p.hex === v.loan!.paint)?.id ?? 'olive', ...(v.loan.camo ? { c: v.loan.camo } : {}) };
    if (v.kind !== 'car') return { ...is, p: (v.kind === 'bike' ? loadBike() : walk.myKart()).paint };
    const { paint: p, look } = loadCar();
    return { ...is, p, ...(look.livery === 'camo' ? { c: look.accent } : {}) };
  };
  /** What we're in, for everyone else to draw */
  function vehicleOf(mode: Mode): Vehicle | null {
    if (mode === 'fly' || mode === 'kart') {
      const m = mode === 'fly' ? loadPlane() : walk.myKart();
      return { k: mode === 'fly' ? 'plane' : 'kart', id: m.model, p: m.paint };
    }
    if (mode !== 'drive') return null;
    // (driving nothing of ours: at the hire boat's wheel)
    const v = walk.own.vehicle;
    return v ? owned(v) : { k: 'boat', id: 'hire', p: 'magenta' };
  }
  walk.others = (x, z, pad, from) => parkedBy(bodies.others, x, z, pad, from);
  let sentVeh: Vehicle | null | undefined;
  /** What the room last heard we've left parked, and when we last looked */
  let sentParked = '';
  let parkedAt = 0;
  const online = () => net.state === 'online' && myId > 0;
  const changed = () => d.online.status({ state: net.state, room: online() ? room : '', players: online() ? remotes.list().length + 1 : 0 });

  /* ----- Little UI helpers ----- */
  /** Names already reported this visit */
  const reported = new Set<string>();
  let toastTimer = 0;
  /** While the Invite button says what it did */
  let inviteSaid = 0;
  /** `stay`: up until the next one */
  function toast(text: string, stay = false) {
    toastEl.textContent = text;
    toastEl.hidden = false;
    toastEl.classList.toggle('is-staying', stay);
    window.clearTimeout(toastTimer);
    if (!stay) toastTimer = window.setTimeout(() => (toastEl.hidden = true), 2600);
  }

  function paintList() {
    const people = remotes.list();
    list.replaceChildren(
      ...people.map((p) => {
        const li = document.createElement('li');
        const rank = RANKS.find((k) => k.id === p.rank) ?? RANKS[0];
        li.innerHTML = '<span class="mp-who"><b></b><span class="mp-rank"></span><span class="mp-kd"></span></span><button type="button" class="mp-mute"></button>';
        li.querySelector('b')!.textContent = p.name;
        const badge = li.querySelector<HTMLElement>('.mp-rank')!;
        badge.textContent = rank.name;
        badge.dataset.rank = rank.id;
        const [kills, deaths] = pvp.tally(p.id);
        li.querySelector('.mp-kd')!.textContent = `${kills} / ${deaths}`;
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
      const full = people.length + 1 >= ROOM_SIZE;
      inviteBtn.disabled = full;
      if (!inviteSaid) inviteBtn.textContent = full ? 'City full' : 'Invite friends';
      status.textContent = people.length ? `${room} · ${people.length} other ${people.length === 1 ? 'Degen' : 'Degens'}` : `${room} · nobody else yet`;
    }
    changed();
  }

  function paintState(s: NetState, detail?: string) {
    dot.dataset.state = s;
    root.classList.toggle('is-online', s === 'online');
    emotes.hidden = s !== 'online';
    boards.online(s === 'online');
    inviteBtn.hidden = s !== 'online';
    if (s !== 'online') emotes.open = false;
    const out = s === 'off' || s === 'full' || s === 'error';
    joinBtn.textContent = !out ? 'Leave' : SOLO ? 'Go online' : 'Rejoin';
    // (nobody leaves for a city of their own: only the way back in shows)
    if (!SOLO) joinBtn.hidden = !out;
    if (s === 'online') return paintList();
    label.textContent = s === 'connecting' || s === 'retrying' ? 'Joining…' : SOLO ? 'Go online' : 'Not in a city';
    status.textContent =
      s === 'connecting'
        ? 'Finding a city…'
        : s === 'retrying'
          ? 'Connection lost · retrying…'
          : s === 'full'
            ? 'Every city is full · try soon'
            : s === 'error'
              ? (detail ?? 'Something went wrong')
              : 'Everyone can shoot everyone · no typing';
    changed();
  }

  /** Into a city: the one to come back to. What's said if a friend's link asked for another */
  function arrived(name: string) {
    const other = invited && numberOf(name) !== city ? missedLine(name) : null;
    // (the link has done its work: a reload later is a visit like any other)
    if (invited) {
      const u = new URL(window.location.href);
      u.searchParams.delete('city');
      window.history.replaceState(window.history.state, '', u);
    }
    invited = false;
    city = numberOf(name);
    return other;
  }

  function goOffline() {
    myId = 0;
    remotes.clear();
    pvp.leave();
    combat.setNet(null);
    profile.setOnline(null);
  }

  /* ----- From the server ----- */
  let fullTimer = 0;
  net.onState((s, detail, code) => {
    if (s !== 'online') goOffline();
    // Out of his city while still walking: said till he's back in one, and full cities knocked on again
    window.clearTimeout(fullTimer);
    const lost = !SOLO && walk.active ? lostNote(s, detail, code) : null;
    if (lost) toast(lost, true);
    if (lost && s === 'full') fullTimer = window.setTimeout(() => walk.active && net.state === 'full' && connect(), FULL_AGAIN);
    // (the page before an update, or after it while the server's still the old one: it reloads by itself, never once he's in the city)
    if (s === 'error' && detail === OLD_PAGE) (window as unknown as { __cityAgain?(): boolean }).__cityAgain?.();
    paintState(s, detail);
    // No good log-in (4006) or banned (4007): no trying again by itself (`refused`), and the log-in that ended is forgotten
    if (code !== 4006 && code !== 4007) return;
    if (SOLO) enabled = false;
    d.online.refuse(detail!);
    if (code === 4006) account.expired(token);
  });
  net.onMessage((m: ServerMsg) => {
    switch (m.t) {
      case 'welcome':
        myId = m.you;
        given = m.s;
        sentVeh = undefined;
        sentParked = '[]';
        placed = false;
        room = m.room;
        remotes.clear();
        pvp.join(m.you, m.profile.look);
        for (const p of m.players) {
          remotes.add(p);
          pvp.tally(p.id, p.kd);
        }
        combat.setNet({ send: (msg) => (msg.t === 'melee' && (fought = performance.now()), net.send(msg)) }, (skin) => net.send({ t: 'skin', skin }), foes);
        combat.setNetProfile(m.profile);
        profile.setOnline(m.profile);
        account.profileChanged(m.profile);
        paintState('online');
        missed = arrived(m.room);
        toast(`Welcome, ${m.profile.name}`);
        break;
      case 'join':
        remotes.add(m.p);
        pvp.tally(m.p.id, m.p.kd ?? [0, 0]);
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
        pvp.look(m.profile.look);
        combat.setNetProfile(m.profile);
        profile.setOnline(m.profile);
        account.profileChanged(m.profile);
        break;
      case 'snap':
        remotes.snapshot(m.pt, m.p.filter((r) => r[0] !== myId));
        combat.netSnap(m.pt, m.tg, m.me);
        pvp.me(m.me[7], m.me[8], m.me[9], m.me[10]);
        break;
      case 'ev':
        combat.netEvents(m.e, myId, (id, out) => remotes.muzzle(id, out));
        if (m.e.some((e) => e[0] === 'w' && e[2] === myId)) fought = performance.now();
        for (const e of m.e) if (pvp.event(e) && e[0] === 'd') paintList();
        break;
      case 'spawn':
        pvp.spawn(m);
        // (stood there by the server: the next message isn't a jump of ours)
        sent.at = 0;
        break;
      case 'emote':
        remotes.emote(m.id, m.e);
        break;
      case 'say':
        remotes.say(m.id, m.i);
        break;
      case 'board':
        boards.got(m);
        break;
      case 'fix':
        walk.fix(...m.p);
        break;
    }
  });
  profile.onLookChange((look) => online() && net.send({ t: 'look', look }));
  profile.onRename(() => online() && net.send({ t: 'rename' }));

  /* ----- Buttons ----- */
  const connect = () => {
    token = account.token;
    net.connect();
  };
  const idle = () => net.state === 'off' || net.state === 'full' || net.state === 'error';
  /** Connected only while walking, online and logged in, and not once turned away till he asks again */
  const join = () => enabled && walk.active && idle() && account.token && !d.online.refused && connect();
  // Another log-in: joined with it (again), so that wallet's profile opens. Logged out: out of the city
  let known = account.token;
  account.subscribe(() => {
    if (account.token === known) return;
    known = account.token;
    const was = !idle();
    if (was) net.disconnect();
    join();
    if (SOLO || known || !was || !walk.active) return;
    paintState('error', LOG_IN);
    toast(lostNote('error', LOG_IN)!, true);
  });
  joinBtn.addEventListener('click', () => {
    if (!SOLO) {
      if (!idle()) return;
      // (no log-in: this opens its card, and logging in joins)
      d.online.set(true);
      return void join();
    }
    if (!idle()) d.online.set(false);
    else if (!enabled) d.online.set(true);
    // Already Online but the last try failed (a full city, an error): try again
    else join();
  });
  // Invite friends: a phone's own share sheet, or the link copied
  const inviteSays = (text: string) => {
    inviteBtn.textContent = text;
    window.clearTimeout(inviteSaid);
    inviteSaid = window.setTimeout(() => {
      inviteSaid = 0;
      paintList();
    }, 2600);
  };
  inviteBtn.addEventListener('click', async () => {
    const n = online() ? numberOf(room) : null;
    if (!n) return;
    const url = inviteLink(window.location, n);
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try {
        return await navigator.share({ title: 'The Trenches', text: 'Join me in The Trenches', url });
      } catch (e) {
        // (they closed it; anything else: copied instead)
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      inviteSays('Link copied');
    } catch {
      // (no clipboard here: shown, to copy by hand)
      window.prompt('Copy this link', url);
    }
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
    if (!online() || pvp.held || !ready()) return;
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
  /** A grenade along the look (B, LB with a gun out and not aiming, the touch button) */
  function throwNade() {
    // (a menu, a shop or the hub up: the keys are theirs)
    if (!walk.active || !online() || root.matches('.is-hub, .is-shopping') || !pvp.throwNade()) return;
    camera.getWorldDirection(dir);
    fought = performance.now();
    net.send({ t: 'nade', d: [r4(dir.x), r4(dir.y), r4(dir.z)] });
  }
  /** Behind somebody (F, Y or the touch button): true if it was that, and nothing else is to come of the press */
  function snapNeck() {
    if (!walk.active || !online() || root.matches('.is-hub, .is-shopping')) return false;
    const id = pvp.snapNeck();
    if (id !== null) {
      fought = performance.now();
      net.send({ t: 'finish', id });
    }
    return id !== null;
  }
  // (before the city's own F: a door next to them doesn't open as well)
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.code !== 'KeyF' || e.repeat || (e.target as HTMLElement).matches?.('input, select, textarea') || !snapNeck()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true
  );
  let padWas = false;
  let padY = false;
  document.addEventListener('keydown', (e) => {
    if (!walk.active || !online() || e.repeat || (e.target as HTMLElement).matches?.('input, select, textarea')) return;
    if (e.code === 'KeyB') throwNade();
    else if (e.code === 'KeyT') {
      emotes.open = !emotes.open;
      if (emotes.open && document.pointerLockElement) document.exitPointerLock();
    } else if (emotes.open && !emotes.closest('[data-hub-emotes]') && /^Digit[1-4]$/.test(e.code)) emote(EMOTES[Number(e.code.slice(5)) - 1].id);
  });

  // The wallet's card, now the city's up: its new name goes through the room when in one (everyone sees it)
  Object.assign(hooks, {
    online: () => d.online.on,
    goOnline: () => d.online.set(true),
    refused: () => d.online.refused,
    rename: () => (online() ? net.send({ t: 'rename' }) : account.rename()),
    opened: d.opened,
  } satisfies AccountHooks);
  d.online.onChange((on) => {
    const was = enabled;
    enabled = on;
    if (on) join();
    // (turned away: it's disconnected already, and the panel says why)
    else if (was && net.state !== 'off') net.disconnect();
    accountUI.refresh();
  });

  /* ----- Every frame ----- */
  return {
    /** The other players (for the headless checks: `?fps` puts the city on the page) */
    get remotes() {
      return remotes;
    },
    get pvp() {
      return pvp;
    },
    /** In a city with others (the hub's top line: netparts.ts) */
    get connected() {
      return online();
    },
    /** Seconds until he's out of the fight he was last in (0: he's not in one), a moment over the server's own count */
    get id() {
      return myId;
    },
    get fighting() {
      return online() ? Math.max(0, PVP.hideAfter + 0.5 - (performance.now() - fought) / 1000) : 0;
    },
    /** Multiplayer picked on the title screen: into a city before he's in the game, behind the loading screen
     * (joinscreen.ts). False if the visitor goes back; the switch is left as it was then */
    async join(start: HTMLElement) {
      const joined = await joinScreen(start, d.server, net, connect, () => accountUI.logIn());
      if (joined) d.online.set(true);
      return joined;
    },
    /** Where he starts, once he's joined: in The Trenches, clear of everybody (trenchstart.ts) */
    start: () => myStart(remotes.spots(), given),
    /** Walking started or stopped: connected only while walking with the switch on Online */
    walkChanged(walking: boolean) {
      if (walking) join();
      else if (net.state !== 'off') net.disconnect();
    },
    update(dt: number, t: number) {
      remotes.update(dt, t, walk.active ? walk.position : undefined);
      pvp.update(dt);
      if (!online()) return;
      if (net.ping) pingEl.textContent = `${net.ping} ms`;
      if (!walk.active) return;
      if (missed && !root.classList.contains('has-start')) {
        toast(missed);
        missed = null;
      }
      const pad = navigator.getGamepads?.().find((g) => g?.connected);
      const lb = !!pad?.buttons[4]?.pressed;
      if (lb && !padWas && combat.armed && !pad!.buttons[6]?.pressed) throwNade();
      padWas = lb;
      const y = !!pad?.buttons[3]?.pressed;
      if (y && !padY) snapNeck();
      padY = y;
      sendAcc += dt;
      if (sendAcc < 1 / INPUT_HZ) return;
      sendAcc = 0;
      const s = walk.netState();
      // (nothing thrown in a home a deed opens: the server has it safe)
      pvp.onFoot = s.mode === 'walk' && !homeInside(s.pos.x, s.pos.z, s.pos.y);
      // Got in or out of something: the room tells everyone what to draw us in
      const veh = vehicleOf(s.mode);
      const swapped = sentVeh === undefined || !sameVehicle(veh, sentVeh);
      // Left something parked, moved it (Bring my car) or had it taken home: the same (looked at twice a second)
      if (swapped || performance.now() - parkedAt > 500) {
        parkedAt = performance.now();
        const v = walk.own.left.map((q): Parked => ({ ...owned(q), at: leftAt(q).at }));
        const is = JSON.stringify(v);
        if (is !== sentParked) {
          sentParked = is;
          net.send({ t: 'parked', v });
        }
      }
      if (swapped) {
        sentVeh = veh;
        net.send({ t: 'veh', v: veh });
      }
      camera.getWorldDirection(dir);
      // Fast travel, the end of a ride or a race, a reset: say it's a jump, or the server puts us back
      const now = performance.now();
      const mode = modeBits(s.mode);
      const warp = sent.at > 0 && isJump(sent, s.pos, (now - sent.at) / 1000, mode);
      sent.x = s.pos.x;
      sent.y = s.pos.y;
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
        (s.low ? FLAG.low : 0) |
        (combat.reloading > 0 ? FLAG.reload : 0) |
        (combat.assisted ? FLAG.assist : 0);
      if (fl & FLAG.fire) fought = now;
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
        ...(remotes.drawnAt === undefined ? {} : { rt: Math.round(remotes.drawnAt * 1000) / 1000 }),
      });
      if (!placed) {
        placed = true;
        pvp.arrived();
      }
    },
  };
}

export type Multiplayer = ReturnType<typeof createMultiplayer>;
