import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const data = JSON.parse(read('mall-data.json'));
const script = read('script.js');
const html = read('index.html');
const context = vm.createContext({});
vm.runInContext(read('mall-data.js'), context);
assert.equal(JSON.stringify(vm.runInContext('DATA', context)), JSON.stringify(data));

test('HTML loads the complete standalone app in dependency order', () => {
  const sources = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.deepEqual(sources, ['mall-data.js', 'feedback-config.js', 'script.js']);
  assert.match(html, /href="style.css"/);
  for (const name of sources) new vm.Script(read(name));
  assert.match(html, /id="feedback-form" method="post" target="feedback-target"/);
});

test('All map nodes, rooms, places and edges have valid references', () => {
  const ids = new Set(data.places.map(p => p.id));
  assert.equal(ids.size, data.places.length);
  assert.deepEqual([...new Set(data.nodes.map(n => n[0]))].sort(), [0, 1, 2]);
  for (const [f, x, y] of data.nodes) {
    assert.ok([0, 1, 2].includes(f) && Number.isFinite(x) && Number.isFinite(y));
  }
  for (const [a, b, w] of data.edges) {
    assert.ok(data.nodes[a] && data.nodes[b] && Number.isFinite(w) && w > 0);
  }
  for (const p of data.places) {
    assert.ok(data.nodes[p.node]);
    assert.equal(data.nodes[p.node][0], p.f);
  }
  for (const r of data.rooms) {
    assert.ok(r.place === null || ids.has(r.place));
    assert.ok(['rect', 'polygon', 'path', 'polyline'].includes(r.tag));
  }
  for (let i=1;i<=5;i++) assert.ok(ids.has('gate' + i));
});

const shortest = script.slice(script.indexOf('function shortest('), script.indexOf('function makeSteps('));
const legs = script.slice(script.indexOf('function routeLegs('), script.indexOf('function floorText('));
vm.runInContext('const graph=DATA.nodes.map(()=>[]); DATA.edges.forEach(([a,b,w])=>{graph[a].push([b,w]);graph[b].push([a,w])});\n' + shortest + legs, context);
const place = (name, f) => data.places.find(p => p.name === name && p.f === f);
const edges = new Set(data.edges.flatMap(([a,b]) => [a+':'+b,b+':'+a]));
function route(a, b) {
  const path = Array.from(vm.runInContext('shortest('+a.node+','+b.node+')', context));
  assert.equal(path[0], a.node);
  assert.equal(path.at(-1), b.node);
  for(let i=1;i<path.length;i++) assert.ok(edges.has(path[i-1]+':'+path[i]));
  return path;
}
test('Dijkstra finds a connected same-floor route', () => {
  const path = route(place('H&M',0), place('Carrefour',0));
  assert.ok(path.every(n => data.nodes[n][0] === 0));
});
test('Dijkstra finds a connected cross-floor route and splits it into floor legs', () => {
  const path = route(place("McDonald's",1), place('Carrefour',0));
  const result = Array.from(vm.runInContext('routeLegs('+JSON.stringify(path)+').map(leg=>leg.f)',context));
  assert.equal(result[0],1); assert.equal(result.at(-1),0);
  assert.ok(result.length >= 2);
});
test('Routes reach floor 2 from floor 0', () => {
  route(place('Carrefour',0),place('H&M',2));
});
test('Same-location route is a single node', () => {
  const p = place('Carrefour', 0);
  assert.deepEqual(route(p,p), [p.node]);
});

function feedback(config) {
  const handlers = {}, timers = [];
  const button = {disabled:true};
  const message = {value:'Sample message', setCustomValidity(v){this.validity=v}, reportValidity(){}, addEventListener(e,fn){handlers[e]=fn}};
  const status = {textContent:''};
  const form = {querySelector:()=>button, addEventListener(e,fn){handlers[e]=fn}, reset(){message.value=''}};
  const sandbox = {document:{getElementById:id=>({'feedback-form':form,'feedback-message':message,'feedback-status':status})[id]},
    setTimeout:(fn,delay)=>{timers.push({fn,delay});return timers.length}, clearTimeout:()=>{}};
  const c = vm.createContext(sandbox);
  vm.runInContext(config ?? read('feedback-config.js'), c);
  vm.runInContext(script.slice(script.indexOf('const feedbackForm=')), c);
  return {form,message,status,button,handlers,timers};
}
test('Feedback uses configured Google Forms fields and clears after submit', () => {
  const {form,message,status,button,handlers,timers} = feedback();
  assert.match(form.action,/^https:\/\/docs\.google\.com\/forms\/d\/e\/.+\/formResponse$/);
  assert.match(message.name,/^entry\.\d+$/);
  assert.equal(button.disabled,false);
  handlers.submit({preventDefault(){assert.fail('Valid submission should not be prevented')}});
  assert.equal(message.value,'Sample message');
  assert.equal(timers[0].delay,0);
  timers.shift().fn();
  assert.equal(message.value,'');
  assert.equal(status.textContent,'Thank you for your feedback!');
  assert.equal(timers[0].delay,3500);
  timers.shift().fn();
  assert.equal(status.textContent,'');
  message.value='  ';
  let prevented=false;
  handlers.submit({preventDefault(){prevented=true}});
  assert.equal(prevented,true);
});
test('A clone can disable feedback until its own form is ready', () => {
  const {message,button,handlers,status} = feedback('const FEEDBACK_CONFIG={formAction:"",messageField:""}');
  assert.equal(button.disabled,true);
  assert.equal(message.disabled,true);
  assert.match(status.textContent,/not configured/);
  let prevented=false;
  handlers.submit({preventDefault(){prevented=true}});
  assert.equal(prevented,true);
});
