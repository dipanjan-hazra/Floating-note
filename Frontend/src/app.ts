export {};

type Kind = 'LINK' | 'VIDEO' | 'PDF' | 'IMAGE' | 'FOLDER' | 'TASK' | 'EMAIL' | 'INSIGHT' | 'PAGE';
type Relation = 'SUPPORTS' | 'DEPENDS_ON' | 'NEXT_STEP' | 'CREATED_FROM' | 'RELATED';
type Pin = { id: string; kind: Kind; title: string; body: string; reference: string; clips: string[]; done: boolean };
type ProjectSpace = { id: string; title: string };
type Orbit = { id: string; title: string; space?: string | null };
type Point = { x: number; y: number };
type Placement = Point & { orbit: string; pin: string };
type Connection = { from: string; to: string; relation: Relation };
type Workspace = { revision: number; orbits: Orbit[]; pins: Pin[]; placements: Placement[]; connections: Connection[]; spaces: ProjectSpace[] };

const kinds: Record<Kind, string> = { LINK: 'Link', VIDEO: 'Video', PDF: 'PDF', IMAGE: 'Image', FOLDER: 'Folder', TASK: 'Task', EMAIL: 'Email', INSIGHT: 'Insight', PAGE: 'Page' };
const relations: Record<Relation, string> = { SUPPORTS: 'Supports', DEPENDS_ON: 'Depends on', NEXT_STEP: 'Next step', CREATED_FROM: 'Created from', RELATED: 'Related to' };
function element<T extends HTMLElement>(id: string): T {
  const value = document.getElementById(id);
  if (!value) throw new Error('Missing UI element: ' + id);
  return value as T;
}
function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') {
  const value = document.createElement(tag);
  value.textContent = text;
  value.className = className;
  return value;
}
function button(text: string, action: () => void, className = '') {
  const control = node('button', text, className);
  control.type = 'button';
  control.addEventListener('click', action);
  return control;
}

const viewport = element('viewport');
const board = element('board');
const cards = element('cards');
const lines = document.querySelector<SVGGElement>('#lines g')!;
const search = element<HTMLInputElement>('search');
const filter = element<HTMLSelectElement>('filter');
const dialog = element<HTMLDialogElement>('dialog');
const dialogBody = element('dialog-body');
const status = element('status');
let workspace: Workspace | undefined;
let active = '';
let saving = false;
let conflict = false;

for (const [key, label] of Object.entries(kinds)) filter.add(new Option(label, key));

async function request(method: 'GET' | 'PUT', snapshot?: Workspace): Promise<Workspace> {
  const response = await fetch('/api/workspace', {
    method,
    headers: { 'X-Dot-Pin': '1', ...(snapshot ? { 'Content-Type': 'application/json' } : {}) },
    body: snapshot ? JSON.stringify(snapshot) : undefined
  });
  if (response.ok) return response.json();
  conflict ||= response.status === 409;
  const messages: Record<number, string> = {
    400: 'Check the field lengths, web URL and connection details.',
    409: 'The workspace changed in another tab. Reload before saving.',
    413: 'This workspace is too large to save. Shorten some notes or clips.'
  };
  throw new Error(messages[response.status] ?? 'The local service could not complete the request.');
}

async function save(change: (next: Workspace) => void) {
  const message = dialog.open ? dialogBody.querySelector<HTMLElement>('.problem') ?? status : status;
  if (!workspace || saving) return false;
  if (conflict) {
    message.textContent = 'Reload the workspace before saving.';
    return false;
  }
  saving = true;
  message.textContent = '';
  const controls = Array.from(dialogBody.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
  controls.forEach(control => control.disabled = true);
  const state = element('save-state');
  state.textContent = 'Saving…';
  try {
    const snapshot = structuredClone(workspace);
    change(snapshot);
    workspace = await request('PUT', snapshot);
    state.textContent = 'Saved locally';
    render();
    return true;
  } catch (error) {
    message.textContent = error instanceof Error ? error.message : 'Save failed.';
    if (dialog.open) message.scrollIntoView({ block: 'nearest' });
    state.textContent = 'Save failed';
    return false;
  } finally {
    saving = false;
    controls.forEach(control => control.disabled = false);
  }
}

function matches(pin: Pin) {
  const term = search.value.trim().toLowerCase();
  return (!filter.value || filter.value === pin.kind)
    && [pin.title, pin.body, pin.reference, ...pin.clips].some(text => text.toLowerCase().includes(term));
}

function curve(from: Point, to: Point, arrow = true) {
  const link = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  const bend = Math.max(35, Math.abs(to.x - from.x) / 2);
  link.setAttribute('d', 'M ' + from.x + ' ' + from.y + ' C ' + (from.x + bend) + ' ' + from.y + ', ' + (to.x - bend) + ' ' + to.y + ', ' + to.x + ' ' + to.y);
  link.setAttribute('stroke', '#9182cb');
  link.setAttribute('stroke-width', '2');
  link.setAttribute('fill', 'none');
  if (arrow) link.setAttribute('marker-end', 'url(#arrow)');
  return link;
}

function renderLines(positions: Map<string, Point>) {
  lines.replaceChildren();
  for (const edge of workspace?.connections ?? []) {
    const from = positions.get(edge.from);
    const to = positions.get(edge.to);
    if (from && to) lines.append(curve({ x: from.x + 208, y: from.y + 59 }, { x: to.x, y: to.y + 59 }));
  }
}
function switchOrbit(id: string) {
  active = id;
  search.value = '';
  filter.value = '';
  viewport.scrollTo(0, 0);
  render();
}
function render() {
  if (!workspace) return;
  const orbit = workspace.orbits.find(item => item.id === active) ?? workspace.orbits[0];
  active = orbit.id;
  element('title').textContent = orbit.title;
  const spaceName = workspace.spaces.find(space => space.id === orbit.space)?.title;
  element('crumb').textContent = spaceName ? spaceName + ' / ' + orbit.title : orbit.title;
  const navigation = element('orbits');
  navigation.replaceChildren();
  for (const group of [{ id: '', title: '' }, ...workspace.spaces]) {
    const items = workspace.orbits.filter(item => (item.space ?? '') === group.id);
    if (!items.length) continue;
    if (group.title) navigation.append(node('p', group.title, 'orbit-group'));
    for (const item of items) {
      const control = button('◉  ' + item.title, () => switchOrbit(item.id), 'rail-item');
      if (item.id === active) control.setAttribute('aria-current', 'page');
      navigation.append(control);
    }
  }
  const pins = new Map(workspace.pins.map(pin => [pin.id, pin]));
  const placements = workspace.placements.filter(item => item.orbit === active);
  const visible = placements.filter(item => matches(pins.get(item.pin)!));
  const positions = new Map(visible.map(item => [item.pin, { x: item.x, y: item.y }]));
  board.style.width = Math.max(0, ...placements.map(item => item.x + 245)) + 'px';
  board.style.height = Math.max(0, ...placements.map(item => item.y + 155)) + 'px';
  cards.replaceChildren(...visible.map(item => makeCard(item, pins.get(item.pin)!, positions)));
  renderLines(positions);
  element('count').textContent = visible.length + (visible.length === 1 ? ' pin' : ' pins');
  const empty = element('empty');
  empty.hidden = visible.length > 0;
  empty.querySelector('h2')!.textContent = placements.length ? 'No matching pins' : 'Your Orbit starts here';
  empty.querySelector('p')!.textContent = placements.length ? 'Clear the search or choose another type.' : 'Add a pin or load a starter Orbit.';
  element('empty-create').hidden = placements.length > 0;
}

function makeCard(placement: Placement, pin: Pin, positions: Map<string, Point>) {
  const card = node('article', '', 'card');
  const place = (point: Point) => {
    card.style.left = point.x + 'px';
    card.style.top = point.y + 'px';
    positions.set(pin.id, point);
  };
  place(placement);
  card.dataset.pin = pin.id;
  card.dataset.kind = pin.kind;
  const title = button(pin.title, () => openPin(pin), 'card-title');
  title.title = pin.title;
  const dot = button('', () => openConnection(pin), 'dot');
  dot.setAttribute('aria-label', 'Connect ' + pin.title);
  let suppressClick = false;
  dot.addEventListener('click', event => {
    if (suppressClick) event.stopImmediatePropagation();
  }, { capture: true });
  card.append(node('span', kinds[pin.kind], 'type'), title, node('p', pin.done ? '✓ Completed' : pin.body || pin.reference || (pin.clips.length ? pin.clips.length + ' clip notes' : '')), dot);

  card.addEventListener('pointerdown', event => {
    if (event.button !== 0 || saving || (event.target instanceof Element && event.target.closest('button') && event.target !== dot)) return;
    const connecting = event.target === dot;
    const start = { x: event.clientX, y: event.clientY };
    const scroll = { x: viewport.scrollLeft, y: viewport.scrollTop };
    let point: Point = placement;
    let moved = false;
    card.setPointerCapture(event.pointerId);
    function move(e: PointerEvent) {
      const dx = e.clientX - start.x + viewport.scrollLeft - scroll.x;
      const dy = e.clientY - start.y + viewport.scrollTop - scroll.y;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      moved = true;
      if (!connecting) {
        point = {
          x: Math.round(Math.max(0, Math.min(50000, placement.x + dx))),
          y: Math.round(Math.max(0, Math.min(50000, placement.y + dy)))
        };
        place(point);
      }
      renderLines(positions);
      if (connecting) {
        const box = board.getBoundingClientRect();
        lines.append(curve({ x: placement.x + 208, y: placement.y + 59 }, { x: e.clientX - box.left, y: e.clientY - box.top }, false));
      }
    }
    function finish(e: PointerEvent) {
      card.removeEventListener('pointermove', move);
      card.removeEventListener('pointerup', finish);
      card.removeEventListener('pointercancel', finish);
      card.removeEventListener('lostpointercapture', finish);
      place(placement);
      renderLines(positions);
      if (e.type !== 'pointerup') return;
      if (connecting) {
        suppressClick = true;
        setTimeout(() => { suppressClick = false; }, 0);
        const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.card')?.dataset.pin;
        if (!moved) openConnection(pin);
        else if (target && target !== pin.id) openConnection(pin, target);
      } else if (moved) {
        void save(next => {
          const position = next.placements.find(item => item.orbit === placement.orbit && item.pin === pin.id)!;
          Object.assign(position, point);
        });
      }
    }
    card.addEventListener('pointermove', move);
    card.addEventListener('pointerup', finish);
    card.addEventListener('pointercancel', finish);
    card.addEventListener('lostpointercapture', finish);
  });
  return card;
}

function modal(title: string) {
  const form = node('form');
  const heading = node('h2', title);
  heading.id = 'dialog-title';
  const problem = node('p', '', 'problem');
  problem.setAttribute('role', 'status');
  dialogBody.replaceChildren(heading, form, problem);
  if (!dialog.open) dialog.showModal();
  queueMicrotask(() => { if (form.isConnected) form.querySelector<HTMLElement>('input, select, button')?.focus(); });
  return form;
}

function field(form: HTMLFormElement, label: string, input: HTMLElement) {
  const wrapper = node('label', label);
  wrapper.append(input);
  form.append(wrapper);
}
function input(value: string, length: number, required = false) {
  const control = node('input');
  control.value = value;
  control.maxLength = length;
  control.required = required;
  return control;
}
function select(options: Record<string, string>, value: string) {
  const control = node('select');
  for (const [key, label] of Object.entries(options)) control.add(new Option(label, key));
  control.value = value;
  return control;
}
function actions(form: HTMLFormElement, label?: string) {
  const row = node('div', '', 'actions');
  row.append(button(label ? 'Cancel' : 'Close', () => dialog.close()));
  if (label) {
    const submit = node('button', label, 'primary');
    submit.type = 'submit';
    row.append(submit);
  }
  form.append(row);
  return row;
}
function error(message: string) {
  dialogBody.querySelector('.problem')!.textContent = message;
}
function nextPosition(next: Workspace, orbit: string): Point {
  const occupied = next.placements.filter(item => item.orbit === orbit);
  for (let slot = 0; slot <= occupied.length; slot++) {
    const point = { x: 35 + (slot % 3) * 250, y: 37 + Math.floor(slot / 3) * 155 };
    if (point.y <= 50000 && !occupied.some(item => Math.abs(item.x - point.x) < 215 && Math.abs(item.y - point.y) < 125)) return point;
  }
  return { x: 35, y: 37 };
}

function renderPage(body: string) {
  const preview = node('section', '', 'details-preview');
  for (const line of body.split('\n')) {
    const heading = /^(#{1,3}) (.+)$/.exec(line);
    const check = /^- \[([ xX])\] (.*)$/.exec(line);
    if (heading) preview.append(node(heading[1].length === 1 ? 'h3' : 'h4', heading[2]));
    else if (check) preview.append(node('div', (check[1] === ' ' ? '☐ ' : '☑ ') + check[2]));
    else preview.append(node('div', line.startsWith('- ') ? '• ' + line.slice(2) : line || ' '));
  }
  return preview;
}

function openPin(existing?: Pin, capture?: { title: string; reference: string; kind: Kind }) {
  if (!workspace || saving) return;
  const orbit = active;
  const form = modal(existing ? 'Edit pin' : 'New pin');
  const title = input(existing?.title ?? capture?.title ?? '', 160, true);
  const kind = select(kinds, existing?.kind ?? capture?.kind ?? 'INSIGHT');
  const reference = input(existing?.reference ?? capture?.reference ?? '', 2048);
  const body = node('textarea');
  body.maxLength = 30000;
  body.value = existing?.body ?? '';
  const done = node('input');
  const placement = workspace.placements.find(item => item.orbit === orbit && item.pin === existing?.id);
  const x = input(String(placement?.x ?? 0), 5);
  const y = input(String(placement?.y ?? 0), 5);
  for (const axis of [x, y]) {
    axis.type = 'number';
    axis.min = '0';
    axis.max = '50000';
    axis.required = true;
  }
  done.type = 'checkbox';
  done.checked = existing?.done ?? false;
  field(form, 'Title', title);
  field(form, 'Type', kind);
  field(form, 'Web URL or folder reference', reference);
  field(form, 'Note', body);
  field(form, 'Task completed', done);
  if (placement) {
    const position = node('div', '', 'position');
    position.append(node('strong', 'Canvas position'));
    const xLabel = node('label', 'Horizontal');
    const yLabel = node('label', 'Vertical');
    xLabel.append(x);
    yLabel.append(y);
    position.append(xLabel, yLabel);
    form.append(position);
  }
  const preview = node('div');
  const update = () => {
    done.parentElement!.hidden = kind.value !== 'TASK';
    body.placeholder = kind.value === 'PAGE' ? '# Heading, - list, - [ ] checklist' : '';
    preview.replaceChildren();
    if (kind.value === 'PAGE' && body.value.trim()) preview.append(renderPage(body.value));
  };
  form.append(preview);
  kind.addEventListener('change', update);
  body.addEventListener('input', update);
  update();

  const clips = [...(existing?.clips ?? [])];
  const list = node('div', '', 'library-list');
  const refresh = () => {
    list.replaceChildren(...clips.map((clip, index) => button(clip + ' ×', () => {
      clips.splice(index, 1);
      refresh();
    })));
  };
  const clip = input('', 1000);
  field(form, 'Clip note', clip);
  form.append(button('Add clip', () => {
    if (!clip.value.trim()) return;
    if (clips.length >= 100) return error('A pin can have up to 100 clip notes.');
    clips.push(clip.value.trim());
    clip.value = '';
    refresh();
  }), list);
  refresh();

  if (existing) {
    if (existing.reference && existing.kind !== 'FOLDER') {
      const link = node('a', 'Open resource ↗');
      link.href = existing.reference;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      form.append(link);
    }
    const edges = workspace.connections.filter(edge => edge.from === existing.id || edge.to === existing.id);
    const connected = node('div', '', 'library-list');
    if (edges.length) connected.append(node('h3', 'Connections'));
    for (const edge of edges) {
      const other = workspace.pins.find(pin => pin.id === (edge.from === existing.id ? edge.to : edge.from))!;
      const row = node('div', '', 'actions');
      row.append(button((edge.from === existing.id ? '→ ' : '← ') + relations[edge.relation] + ' · ' + other.title, () => openPin(other)));
      row.append(button('Remove', async () => {
        if (await save(next => { next.connections = next.connections.filter(item => item.from !== edge.from || item.to !== edge.to || item.relation !== edge.relation); })) openPin(existing);
      }));
      connected.append(row);
    }
    form.append(connected);
  }

  const row = actions(form, 'Save pin');
  if (existing) {
    const placed = workspace.placements.some(item => item.orbit === orbit && item.pin === existing.id);
    row.prepend(button(placed ? 'Remove from Orbit' : 'Place in Orbit', async () => {
      if (await save(next => {
        if (placed) next.placements = next.placements.filter(item => item.orbit !== orbit || item.pin !== existing.id);
        else next.placements.push({ orbit, pin: existing.id, ...nextPosition(next, orbit) });
      })) dialog.close();
    }));
    row.prepend(button('Delete pin…', () => confirmDelete(existing)));
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!title.value.trim()) return error('Enter a title.');
    if (clip.value.trim() && clips.length >= 100) return error('A pin can have up to 100 clip notes.');
    const data: Pin = {
      id: existing?.id ?? crypto.randomUUID(), title: title.value.trim(), kind: kind.value as Kind,
      body: body.value, reference: reference.value.trim(), done: kind.value === 'TASK' && done.checked,
      clips: clip.value.trim() ? [...clips, clip.value.trim()] : clips
    };
    if (await save(next => {
      if (existing) {
        next.pins = next.pins.map(pin => pin.id === existing.id ? data : pin);
        if (placement) {
          const position = next.placements.find(item => item.orbit === orbit && item.pin === existing.id)!;
          Object.assign(position, { x: x.valueAsNumber, y: y.valueAsNumber });
        }
      }
      else {
        next.pins.push(data);
        next.placements.push({ orbit, pin: data.id, ...nextPosition(next, orbit) });
      }
    })) dialog.close();
  });
}

function confirmDelete(pin: Pin) {
  const form = modal('Delete pin?');
  form.append(node('p', 'Delete “' + pin.title + '” and its connections, clip notes and placements from this workspace.'));
  actions(form, 'Delete pin');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (await save(next => {
      next.pins = next.pins.filter(item => item.id !== pin.id);
      next.placements = next.placements.filter(item => item.pin !== pin.id);
      next.connections = next.connections.filter(edge => edge.from !== pin.id && edge.to !== pin.id);
    })) dialog.close();
  });
}

function openConnection(pin: Pin, target?: string) {
  if (!workspace || saving) return;
  const form = modal('Connect ' + pin.title);
  const options = workspace.pins.filter(item => item.id !== pin.id);
  if (!options.length) {
    form.append(node('p', 'Add another pin to create a connection.'));
    actions(form);
    return;
  }
  const to = select(Object.fromEntries(options.map(item => [item.id, item.title])), target ?? options[0].id);
  const relation = select(relations, 'RELATED');
  field(form, 'To pin', to);
  field(form, 'Relationship', relation);
  actions(form, 'Connect pins');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (workspace?.connections.some(edge => edge.from === pin.id && edge.to === to.value && edge.relation === relation.value)) return error('This connection already exists.');
    if (await save(next => next.connections.push({ from: pin.id, to: to.value, relation: relation.value as Relation }))) dialog.close();
  });
}

function library(kind?: Kind) {
  if (!workspace || saving) return;
  const form = modal(kind === 'EMAIL' ? 'Mail Hub' : kind ? kinds[kind] + 's' : 'Pin library');
  if (kind === 'EMAIL') form.append(node('p', 'Manual email references saved to Dot Pin.'));
  const find = input(search.value, 200);
  field(form, 'Search all workspace pins', find);
  const list = node('div', '', 'library-list');
  form.append(list);
  const populate = () => {
    const term = find.value.trim().toLowerCase();
    const pins = workspace!.pins.filter(pin => (!kind || kind === pin.kind)
      && [pin.title, pin.body, pin.reference, ...pin.clips].some(value => value.toLowerCase().includes(term)));
    list.replaceChildren(...pins.map(pin => button((pin.done ? '✓ ' : '') + kinds[pin.kind] + ' · ' + pin.title, () => openPin(pin))));
    if (!pins.length) list.append(node('p', 'No pins found.'));
  };
  find.addEventListener('input', populate);
  form.addEventListener('submit', event => event.preventDefault());
  populate();
  actions(form);
}

function addOrbit(starter = false) {
  if (!workspace || saving) return;
  const form = modal(starter ? 'Add a starter Orbit' : 'New Orbit');
  const title = input(starter ? 'Video project' : '', 160, true);
  field(form, 'Name', title);
  const space = chooseSpace(workspace.orbits.find(orbit => orbit.id === active)?.space);
  if (workspace.spaces.length) field(form, 'Project Space', space);
  const templates = { VIDEO: 'Video project', STUDY: 'Study project', DELIVERY: 'Delivery project' };
  const template = select(templates, 'VIDEO');
  if (starter) {
    field(form, 'Template', template);
    let previous = templates.VIDEO as string;
    template.addEventListener('change', () => {
      const name = templates[template.value as keyof typeof templates];
      if (title.value === previous || !title.value.trim()) title.value = name;
      previous = name;
    });
  }
  actions(form, 'Add Orbit');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!title.value.trim()) return error('Enter an Orbit name.');
    const id = crypto.randomUUID();
    if (await save(next => {
      next.orbits.push({ id, title: title.value.trim(), space: space.value || null });
      if (starter) populateStarter(next, id, template.value);
    })) {
      dialog.close();
      switchOrbit(id);
    }
  });
}

function chooseSpace(current?: string | null) {
  return select({ '': 'Workspace', ...Object.fromEntries(workspace!.spaces.map(space => [space.id, space.title])) }, current ?? '');
}

function projects() {
  if (!workspace || saving) return;
  const form = modal('Project Spaces');
  const orbit = workspace.orbits.find(item => item.id === active)!;
  const current = chooseSpace(orbit.space);
  field(form, 'Project Space for ' + orbit.title, current);
  const name = input('', 160);
  field(form, 'New Project Space name', name);
  form.append(node('p', 'Entering a new name creates a Project Space for this Orbit.'));
  actions(form, 'Save Project Space');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (await save(next => {
      const item = next.orbits.find(candidate => candidate.id === orbit.id)!;
      item.space = current.value || null;
      if (name.value.trim()) {
        const id = crypto.randomUUID();
        next.spaces.push({ id, title: name.value.trim() });
        item.space = id;
      }
    })) dialog.close();
  });
}

function quickLaunch() {
  if (!workspace || saving) return;
  const form = modal('Quick Launch');
  const links = workspace.pins.filter(pin => pin.reference && pin.kind !== 'FOLDER');
  const list = node('div', '', 'library-list');
  for (const pin of links) {
    const link = node('a', pin.title + ' ↗');
    link.href = pin.reference;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    list.append(link);
  }
  form.append(links.length ? list : node('p', 'Add a web URL to a Pin to open it here.'));
  actions(form);
}

function patterns() {
  if (!workspace || saving) return;
  const form = modal('My Digital Patterns');
  form.append(node('p', 'From Pins, notes and connections saved in this workspace.'));
  const stats = node('ul');
  const pins = workspace.pins;
  for (const [count, label] of [
    [pins.length, 'Pins'],
    [pins.reduce((sum, pin) => sum + pin.clips.length, 0), 'Clip Notes'],
    [workspace.connections.length, 'connections'],
    [pins.filter(pin => pin.done).length, 'completed tasks']
  ]) stats.append(node('li', count + ' ' + label));
  form.append(stats);
  actions(form);
}

function populateStarter(next: Workspace, orbit: string, template: string) {
  const workflows: Record<string, Array<[Kind, string, string]>> = {
    VIDEO: [
      ['LINK', 'Research sources', 'Collect links and questions for the next video.'],
      ['INSIGHT', 'What I learned', 'Explain the topic in your own words.'],
      ['PAGE', 'Script outline', '# Opening\n- [ ] Write the hook\n- [ ] Check citations'],
      ['TASK', 'Pre-production', 'Prepare the shot list and equipment.'],
      ['TASK', 'Shoot', 'Record A-roll and B-roll.'],
      ['TASK', 'Edit', 'Build a rough cut and review it.'],
      ['TASK', 'Repurpose', 'Make a short clip from the edit.'],
      ['TASK', 'Publish', 'Prepare the title and description.'],
      ['INSIGHT', 'Analytics notes', 'Record what worked and what to try next.']
    ],
    STUDY: [
      ['VIDEO', 'Lecture', 'Add the lecture link and key timestamps.'],
      ['PDF', 'Reading', 'Link the assigned reading.'],
      ['INSIGHT', 'Explain the idea', 'Summarize the idea in your own words.'],
      ['PAGE', 'Revision page', '# Questions\n- [ ] Practice without notes'],
      ['TASK', 'Exam practice', 'Review errors from a timed practice session.']
    ],
    DELIVERY: [
      ['PAGE', 'Project brief', '# Outcome\n- [ ] Confirm acceptance criteria'],
      ['LINK', 'Research', 'Collect relevant documents and sources.'],
      ['EMAIL', 'Stakeholder input', 'Add a reference or summarize the request.'],
      ['INSIGHT', 'Decision notes', 'Record the decision and why it was made.'],
      ['TASK', 'Deliver work', 'Review and hand off the deliverable.']
    ]
  };
  const steps = workflows[template];
  let previous: string | undefined;
  steps.forEach(([kind, title, body], index) => {
    const id = crypto.randomUUID();
    next.pins.push({ id, kind, title, body, reference: '', clips: template === 'VIDEO' && index === 0 ? ['Check statistics against the original source.'] : [], done: false });
    next.placements.push({ orbit, pin: id, x: 40 + (index % 3) * 266, y: 48 + Math.floor(index / 3) * 172 });
    if (previous) next.connections.push({ from: previous, to: id, relation: index === 1 ? 'SUPPORTS' : 'NEXT_STEP' });
    previous = id;
  });
}

function captureFromFragment() {
  const data = new URLSearchParams(location.hash.slice(1));
  const reference = data.get('capture');
  if (!reference) return;
  history.replaceState(null, '', location.pathname + location.search);
  if (!/^https?:\/\//i.test(reference) || reference.length > 2048) return;
  openPin(undefined, { title: (data.get('title') || reference).slice(0, 160), reference, kind: 'LINK' });
}
element('create').onclick = () => openPin();
element('empty-create').onclick = () => openPin();
element('add-orbit').onclick = () => addOrbit();
element('starter').onclick = () => addOrbit(true);
element('library').onclick = () => library();
element('projects').onclick = projects;
element('tasks').onclick = () => library('TASK');
element('pages').onclick = () => library('PAGE');
element('mail').onclick = () => library('EMAIL');
element('launch').onclick = quickLaunch;
element('patterns').onclick = patterns;
element('reset-view').onclick = () => viewport.scrollTo(0, 0);
search.addEventListener('input', render);
filter.addEventListener('change', render);
dialog.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
async function initialize() {
  try {
    workspace = await request('GET');
    render();
    captureFromFragment();
  } catch {
    status.textContent = 'Cannot reach the local service. Start Dot Pin, then reload this page.';
  }
}
void initialize();
