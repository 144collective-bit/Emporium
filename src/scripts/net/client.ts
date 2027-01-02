/*
 * The browser's connection to the game server: one WebSocket, reconnecting
 * with a growing delay if it drops. It says hello with the wallet log-in's
 * session token (account.ts): playing online takes one.
 */
import { PROTOCOL, type ClientMsg, type ServerMsg } from './protocol';

/** What a player with no good log-in reads */
export const LOG_IN = 'Log in to play online';

/** Server close codes that mean "don't come straight back" (see server/src/room.ts) */
const STOP: Record<number, string> = {
  4001: 'Playing in another tab',
  4002: 'Disconnected: too many messages',
  4006: LOG_IN,
  // (said in full by the `banned` message before it: `bannedLine()`)
  4007: "You can't play online right now",
};

const REASONS: Record<string, string> = { cheating: 'cheating', harassment: 'harassment', disruptive: 'disruptive play', evading: 'getting round a ban' };
/** What a banned player reads: until when (to the minute, in their own time; null: for good), and why if the reason is a known one */
export function bannedLine(until: number | null, why: string) {
  const reason = Object.hasOwn(REASONS, why) ? ` Reason: ${REASONS[why]}.` : '';
  if (until === null) return `You can't play online with this wallet.${reason}`;
  const at = new Date(Math.ceil(until / 60_000) * 60_000);
  const day = at.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const time = at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `You can't play online until ${day}, ${time}.${reason}`;
}

export type NetState = 'off' | 'connecting' | 'online' | 'retrying' | 'full' | 'error';

export interface NetClient {
  readonly state: NetState;
  /** Round trip to the server in ms (0 until measured) */
  readonly ping: number;
  connect(): void;
  disconnect(): void;
  send(msg: ClientMsg): void;
  onMessage(fn: (msg: ServerMsg) => void): void;
  /** `code`: why the server closed the connection, if it did and meant it (`STOP`) */
  onState(fn: (state: NetState, detail?: string, code?: number) => void): void;
}

/**
 * `auth`: the wallet log-in's session token (account.ts): the room opens that wallet's profile. `city`: the number of the city
 * to ask for (a friend's link, or the one he was in), null for any. `start`: the number of the start his page has ready
 * (trenchstart.ts), nothing once he's walking
 */
export function createNetClient(base: string, auth: () => string | null, city: () => number | null = () => null, start: () => number | undefined = () => undefined): NetClient {
  // https:// or wss:// both work; a page on https can only open wss://
  const url = base.replace(/\/$/, '').replace(/^http/, 'ws') + '/play';
  let ws: WebSocket | null = null;
  let state: NetState = 'off';
  let want = false;
  let tries = 0;
  let retry = 0;
  let pinger = 0;
  let ping = 0;
  const onMsg: ((m: ServerMsg) => void)[] = [];
  const onSt: ((s: NetState, d?: string, code?: number) => void)[] = [];
  const set = (s: NetState, d?: string, code?: number) => {
    state = s;
    for (const f of onSt) f(s, d, code);
  };

  function open() {
    window.clearTimeout(retry);
    set(tries ? 'retrying' : 'connecting');
    let sock: WebSocket;
    try {
      const n = city();
      sock = new WebSocket(n ? `${url}?city=${n}` : url);
    } catch {
      return later();
    }
    ws = sock;
    sock.onopen = () => {
      sock.send(JSON.stringify({ t: 'hello', v: PROTOCOL, auth: auth() ?? undefined, s: start() } satisfies ClientMsg));
    };
    sock.onmessage = (ev) => {
      let m: ServerMsg;
      try {
        m = JSON.parse(ev.data);
      } catch {
        return;
      }
      if (m.t === 'welcome') {
        tries = 0;
        set('online');
        window.clearInterval(pinger);
        pinger = window.setInterval(() => sock.readyState === 1 && sock.send(JSON.stringify({ t: 'ping', c: performance.now() })), 5000);
      } else if (m.t === 'pong') ping = Math.round(performance.now() - m.c);
      else if (m.t === 'full') {
        want = false;
        set('full');
      } else if (m.t === 'error') {
        want = false;
        set('error', m.m);
      } else if (m.t === 'banned') {
        want = false;
        set('error', bannedLine(m.until, m.why), 4007);
      }
      for (const f of onMsg) f(m);
    };
    sock.onclose = (e) => {
      if (ws !== sock) return;
      window.clearInterval(pinger);
      ws = null;
      // Closed on purpose by the server: retrying would only make things worse
      // (two tabs would keep knocking each other off)
      const why = STOP[e.code];
      if (want && why) {
        want = false;
        set('error', why, e.code);
      } else if (want) later();
      else if (state === 'online' || state === 'connecting' || state === 'retrying') set('off');
    };
  }
  function later() {
    tries++;
    set('retrying');
    retry = window.setTimeout(open, Math.min(15000, 1000 * 2 ** Math.min(tries - 1, 4)));
  }

  return {
    get state() {
      return state;
    },
    get ping() {
      return ping;
    },
    connect() {
      if (want) return;
      want = true;
      tries = 0;
      open();
    },
    disconnect() {
      want = false;
      window.clearTimeout(retry);
      const s = ws;
      ws = null;
      s?.close();
      set('off');
    },
    send(msg) {
      if (ws?.readyState === 1) ws.send(JSON.stringify(msg));
    },
    onMessage(fn) {
      onMsg.push(fn);
    },
    onState(fn) {
      onSt.push(fn);
    },
  };
}
