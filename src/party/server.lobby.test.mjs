// The shared global-lobby room forgets players as soon as they disconnect,
// so its STATE_UPDATE broadcasts stay the size of who is online; game rooms
// keep a disconnected player's entry so they can reconnect mid-game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import Server from './server.js';

function makeServer(id) {
  const sent = [];
  const room = { id, storage: { async get() {}, async put() {}, async delete() {}, async list() { return new Map(); } }, broadcast: (m) => sent.push(m) };
  return { srv: new Server(room), sent };
}
const connect = (srv, id, query = 'name=P') =>
  srv.onConnect({ id }, { request: new Request(`https://x.partykit.dev/parties/main/room?${query}`) });

test('global-lobby drops disconnected players', () => {
  const { srv, sent } = makeServer('global-lobby');
  for (let i = 0; i < 5; i++) { connect(srv, `c${i}`); srv.onClose({ id: `c${i}` }); }
  connect(srv, 'live');
  assert.deepEqual(Object.keys(srv.state.players), ['live']);
  const last = JSON.parse(sent.at(-1));
  assert.deepEqual(Object.keys(last.state.players), ['live']);
});

test('game rooms keep a disconnected player for reconnects', () => {
  const { srv } = makeServer('ROOM42');
  connect(srv, 'a', 'name=A&playerKey=key-a');
  srv.onClose({ id: 'a' });
  assert.equal(srv.state.players.a.connected, false);
  connect(srv, 'a2', 'name=A&playerKey=key-a');
  assert.deepEqual(Object.keys(srv.state.players), ['a2']);
  assert.equal(srv.state.players.a2.connected, true);
});

// 個人賽房間：主持人的連線換了 id（重新整理、或第一次玩的人先開房才打名字）
// → 主持人身分要跟著人走，不然沒有人能按「比賽開始」。
test('the host seat follows the host when they reconnect under a new connection id', () => {
  const { srv, sent } = makeServer('ROOM43');
  connect(srv, 'first', 'name=Player123&playerKey=key-host&mode=individual');
  assert.equal(srv.state.host, 'first');
  connect(srv, 'guest', 'name=Guest&playerKey=key-guest');
  connect(srv, 'host2', 'name=大衛&playerKey=key-host');
  srv.onClose({ id: 'first' });
  assert.equal(srv.state.host, 'host2');
  assert.equal(srv.state.hostName, '大衛');
  assert.deepEqual(Object.keys(srv.state.players).sort(), ['guest', 'host2']);
  assert.equal(srv.state.players.host2.connected, true, '舊連線關閉不會把人標成離開');
  const last = JSON.parse(sent.at(-1));
  assert.equal(last.state.host, 'host2', '廣播給全房的主持人也更新了');
});

test('a guest reconnecting never takes the host seat', () => {
  const { srv } = makeServer('ROOM44');
  connect(srv, 'host', 'name=Host&playerKey=key-host');
  connect(srv, 'guest', 'name=Guest&playerKey=key-guest');
  connect(srv, 'guest2', 'name=Guest&playerKey=key-guest');
  assert.equal(srv.state.host, 'host');
});

test('a POSTed ripple reaches open maps, and is a quiet no-op when nobody watches', async () => {
  const post = (body) => new Request('https://x.workers.dev/parties/main/global-lobby', { method: 'POST', body: JSON.stringify(body) });
  const sent = [];
  let conns = [];
  const room = { id: 'global-lobby', storage: { async get() {}, async put() {}, async delete() {}, async list() { return new Map(); } }, broadcast: (m) => sent.push(m), getConnections: () => conns };
  const srv = new Server(room);
  let res = await srv.onRequest(post({ type: 'PULSE', name: '小明', action: 'listen' }));
  assert.equal(res.status, 204);
  assert.equal(sent.length, 0);
  conns = [{ id: 'map-viewer' }];
  await srv.onRequest(post({ type: 'PULSE', name: '小明', action: 'done' }));
  await srv.onRequest(post({ type: 'PULSE', name: '小明', action: 'done' })); // within 400ms
  assert.equal(sent.length, 1);
  assert.deepEqual((({ type, name, action }) => ({ type, name, action }))(JSON.parse(sent[0])), { type: 'PULSE', name: '小明', action: 'done' });
});
