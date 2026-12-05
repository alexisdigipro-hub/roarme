import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Avatar, I, Lens, Modal } from './ui.js';
import { errText, foldHas, nameOf, supabase } from './lib.js';
import { usePrefs } from './prefs.js';
import { locale, tr } from './i18n.js';
import { TasksCalendar } from './calendar.js';
import { RemindersList } from './reminders.js';
import { COLS, PRIORITY, STATUS, active } from './taskCore.js';
// links in a task's notes can be clicked: web pages, and roarmail://message/… that a task made in RoarMail carries
// back to its email (Oct 2026)
function NoteText({ text }) {
    return String(text).split(/(https?:\/\/[^\s<>"']+|roarmail:\/\/message\/[A-Za-z0-9%._~?=&-]+)/g).map((p, i) => (i % 2
        ? _jsx("a", { href: p, target: "_blank", rel: "noopener noreferrer", onClick: (e) => e.stopPropagation(), children: /^roarmail:/.test(p) ? tr('Open the email in RoarMail') : p }, i)
        : p));
}
/* Tasks (Alex, 18 Oct): a small task manager beside the chats, after the hub's Tasks. Never posted into a
   conversation (it would fill the chats): the Tasks button opens a panel that stays open while you move between
   chats. A task goes to you or to someone in your Contacts (anyone you share a chat with); for someone else it
   waits until they accept or decline it. The rules live in the database too (supabase/tasks.sql). */
/* the shared part lives in taskCore.js */
const dueText = (iso) => {
    if (!iso)
        return '';
    const d = new Date(`${iso}T12:00:00`), today = new Date();
    today.setHours(12, 0, 0, 0);
    const days = Math.round((d - today) / 864e5);
    if (days === 0)
        return tr('Today');
    if (days === 1)
        return tr('Tomorrow');
    if (days === -1)
        return tr('Yesterday');
    return d.toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' });
};
const overdue = (t) => t.due && active(t) && new Date(`${t.due}T23:59:59`) < new Date();
const byDue = (a, b) => (a.due || '9999').localeCompare(b.due || '9999') || (b.priority === 'high') - (a.priority === 'high') || b.created_at.localeCompare(a.created_at);
/* the panel: For me (with what waits for an answer on top), Given, Done */
export function TasksPanel({ me, people, contacts, kit, onClose, onEdge, toast, rooms = [], titleOf = () => '', onOpenChat = () => { } }) {
    // the THEMADLIONS tab left Tasks (Alex, 21 Oct: "no point"); a device that was on it opens on All
    const tabsDown = usePrefs().folderTabs === 'bottom';
    const [tab, setTab] = useState(() => { try {
        const t = localStorage.getItem('roarme-tasks-tab');
        return t && t !== 'hub' ? t : 'all';
    }
    catch {
        return 'all';
    } });
    const pickTab = (v) => { setTab(v); try {
        localStorage.setItem('roarme-tasks-tab', v);
    }
    catch { /* private window */ } };
    // on a phone a swipe left or right across the list goes to the next or previous tab, as with the chat folders (Alex, 19 Oct)
    const swipe = useRef(null);
    const onSwipe = {
        onTouchStart: (e) => { swipe.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; },
        onTouchEnd: (e) => {
            const st = swipe.current;
            swipe.current = null;
            if (!st || !window.matchMedia('(max-width: 760px)').matches)
                return;
            const dx = e.changedTouches[0].clientX - st.x, dy = e.changedTouches[0].clientY - st.y;
            if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5)
                return;
            const order = ['all', 'mine', 'given', 'done', 'reminders'];
            const next = order[order.indexOf(tab) + (dx < 0 ? 1 : -1)];
            if (next)
                pickTab(next);
            else
                onEdge?.(dx < 0 ? 1 : -1); // past All or Done: the screen beside Tasks in the bar at the foot
        },
    };
    // the calendar under the tasks (Alex, 18 Oct): the calendar button shows it at the foot of the panel and hides it
    const [cal, setCal] = useState(() => { try {
        return localStorage.getItem('roarme-tasks-cal') === '1';
    }
    catch {
        return false;
    } });
    const flipCal = () => setCal((v) => { try {
        localStorage.setItem('roarme-tasks-cal', v ? '0' : '1');
    }
    catch { /* private window */ } return !v; });
    const [edit, setEdit] = useState(null); // true for a new task, or the task being changed
    const [view, setView] = useState(null); // the id of the task open in its window
    const { tasks, setTasks } = kit;
    const person = (id) => (id === me.id ? me : people[id]);
    const forMe = tasks.filter((t) => t.assignee === me.id && active(t)).sort(byDue);
    const asks = forMe.filter((t) => t.status === 'pending');
    const todo = forMe.filter((t) => t.status !== 'pending');
    const given = tasks.filter((t) => t.created_by === me.id && t.assignee !== me.id && t.status !== 'done').sort(byDue);
    const done = tasks.filter((t) => t.status === 'done').sort((a, b) => (b.done_at || '').localeCompare(a.done_at || '')).slice(0, 60);
    // All (Alex, 18 Oct): everything together, what waits for your answer first, then the open ones by date, then done
    const open = tasks.filter((t) => t.status !== 'done' && !(t.assignee === me.id && t.status === 'pending')).sort(byDue);
    const shown = view && tasks.find((t) => t.id === view);
    // as wide as you dragged it, like the chat list (Alex, 18 Oct): drag its left edge, double-click to reset
    const TW = 360;
    const [tw, setTw] = useState(() => { try {
        return Math.max(320, Number(localStorage.getItem('roarme-tasks-w')) || TW);
    }
    catch {
        return TW;
    } });
    const maxW = () => {
        const side = document.querySelector('.app > .side');
        const left = side ? side.getBoundingClientRect().right : 0;
        return Math.max(320, Math.min(720, window.innerWidth - left - 440)); // the chat keeps room to breathe
    };
    const keepW = (w) => { try {
        localStorage.setItem('roarme-tasks-w', String(w));
    }
    catch { /* private window */ } };
    const drag = (e) => {
        e.preventDefault();
        const x0 = e.clientX, w0 = box.current?.offsetWidth || tw;
        let w = w0;
        // while dragging only the width moves, once a frame; the panel is drawn again once, at the end
        let frame = 0;
        const move = (ev) => {
            w = Math.round(Math.min(maxW(), Math.max(320, w0 - (ev.clientX - x0))));
            if (!frame)
                frame = requestAnimationFrame(() => { frame = 0; box.current?.style.setProperty('--tasks-w', `${Math.min(w, 720)}px`); });
        };
        const up = () => {
            cancelAnimationFrame(frame);
            setTw(w);
            document.removeEventListener('pointermove', move);
            document.removeEventListener('pointerup', up);
            document.body.classList.remove('resizing');
            keepW(w);
        };
        document.body.classList.add('resizing');
        document.addEventListener('pointermove', move);
        document.addEventListener('pointerup', up);
    };
    // the same glass, corners, shadow and height as the chat beside it, whatever the theme (Alex, 18 Oct)
    const box = useRef(null);
    useLayoutEffect(() => {
        const el = box.current;
        if (!el)
            return undefined;
        const fit = () => {
            const main = document.querySelector('.app > .main');
            const phone = window.matchMedia('(max-width: 760px)').matches;
            const keys = ['background', 'backgroundColor', 'border', 'borderRadius', 'boxShadow', 'backdropFilter', 'webkitBackdropFilter', 'top', 'bottom', 'right', 'paddingBottom'];
            const app = document.querySelector('.app');
            if (phone || !main || !app) {
                keys.forEach((k) => { el.style[k] = ''; });
                app?.style.removeProperty('--tasks-pad');
                // on a phone the bar at the foot stays under the panel while it shows (Alex, 18 Oct); inside a chat there is none
                const foot = phone ? document.querySelector('.app > .side > .foot') : null;
                const fr = foot && foot.offsetParent ? foot.getBoundingClientRect() : null;
                if (fr && fr.height) {
                    el.style.bottom = `${Math.round(window.innerHeight - fr.top + 6)}px`;
                    el.style.paddingBottom = '10px';
                    el.style.borderRadius = '0 0 24px 24px';
                }
                return;
            }
            // where the columns sit in the layout, not where they are drawn: on opening they slide in (an animation
            // that moves them), and measuring them mid-slide put the panel out of line until the window was resized
            const ar = app.getBoundingClientRect();
            const lay = (n) => ({ left: ar.left + n.offsetLeft, top: ar.top + n.offsetTop, right: ar.left + n.offsetLeft + n.offsetWidth, bottom: ar.top + n.offsetTop + n.offsetHeight });
            const cs = getComputedStyle(main), r = lay(main);
            el.style.background = cs.background;
            el.style.backgroundColor = cs.backgroundColor;
            el.style.border = cs.border;
            el.style.borderRadius = cs.borderRadius;
            el.style.boxShadow = cs.boxShadow;
            el.style.backdropFilter = cs.backdropFilter;
            el.style.webkitBackdropFilter = cs.webkitBackdropFilter || cs.backdropFilter;
            el.style.top = `${Math.round(r.top)}px`;
            el.style.bottom = `${Math.round(window.innerHeight - r.bottom)}px`;
            // the gaps come from the columns on the left, not from the top (the Mac app keeps room up there for the
            // window's buttons): the outer margin as on the left edge, the gap as between the chat list and the chat
            const side = document.querySelector('.app > .side');
            const sr = side ? lay(side) : null;
            const edge = sr ? Math.max(0, Math.round(sr.left)) : Math.round(r.top);
            const gap = sr ? Math.max(0, Math.round(r.left - sr.right)) : edge;
            el.style.right = `${edge}px`;
            app?.style.setProperty('--tasks-pad', `${Math.round(el.offsetWidth + edge + gap)}px`);
        };
        fit();
        const later = () => requestAnimationFrame(() => requestAnimationFrame(fit));
        const main = document.querySelector('.app > .main');
        const ro = new ResizeObserver(fit);
        if (main)
            ro.observe(main);
        const sideEl = document.querySelector('.app > .side');
        if (sideEl)
            ro.observe(sideEl);
        ro.observe(el);
        window.addEventListener('resize', fit);
        window.addEventListener('roarme-prefs', later);
        // and once more when the opening slide-in ends
        const appEl = document.querySelector('.app');
        appEl?.addEventListener('animationend', later);
        const settle = setTimeout(fit, 1200);
        const mo = new MutationObserver(later);
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-mode', 'data-bubbles', 'class', 'style'] });
        return () => { clearTimeout(settle); appEl?.removeEventListener('animationend', later); ro.disconnect(); mo.disconnect(); window.removeEventListener('resize', fit); window.removeEventListener('roarme-prefs', later); document.querySelector('.app')?.style.removeProperty('--tasks-pad'); };
    }, []);
    const patch = async (t, change, ok) => {
        const before = tasks;
        setTasks((list) => list.map((x) => (x.id === t.id ? { ...x, ...change } : x)));
        const { data, error } = await supabase.from('roar_tasks').update(change).eq('id', t.id).select(COLS).single();
        if (error) {
            setTasks(before);
            toast(errText(error));
            return false;
        }
        setTasks((list) => list.map((x) => (x.id === t.id ? data : x)));
        if (ok)
            toast(ok);
        return true;
    };
    const tick = (t) => patch(t, { status: t.status === 'done' ? 'open' : 'done' }, t.status === 'done' ? '' : 'Done');
    const row = (t) => {
        const mineToDo = t.assignee === me.id;
        const other = person(mineToDo ? t.created_by : t.assignee);
        const subs = Array.isArray(t.subtasks) ? t.subtasks : [];
        const canTick = (t.status === 'open' || t.status === 'doing' || t.status === 'done') && (t.assignee === me.id || t.created_by === me.id);
        return (_jsxs("div", { className: `task${t.status === 'done' ? ' done' : ''}${t.status === 'pending' && t.assignee === me.id ? ' asks' : ''}`, children: [_jsx("button", { type: "button", className: `task-check${t.status === 'done' ? ' on' : ''}`, disabled: !canTick, onClick: () => tick(t), "aria-label": t.status === 'done' ? 'Not done' : 'Done', title: canTick ? (t.status === 'done' ? 'Not done' : 'Done') : STATUS[t.status] }), _jsxs("button", { type: "button", className: "task-main", onClick: () => setView(t.id), children: [_jsxs("b", { children: [t.priority === 'high' && _jsx("i", { className: "task-hi", title: "High priority", children: "!" }), t.title] }), _jsxs("span", { className: "task-meta", children: [t.created_by === t.assignee ? _jsx("span", { children: tr('For you') })
                                    : _jsxs("span", { className: "task-who", children: [_jsx(Avatar, { src: other?.avatar_url, name: nameOf(other), size: 18 }), tr(mineToDo ? 'From' : 'To'), " ", nameOf(other)] }), t.due && _jsxs("span", { className: `task-due${overdue(t) ? ' late' : ''}`, children: [I.calendar, overdue(t) ? tr('Overdue') : dueText(t.due)] }), subs.length > 0 && _jsxs("span", { children: ["\u2611 ", subs.filter((s) => s.done).length, "/", subs.length] }), t.created_by === me.id && t.assignee !== me.id && t.status !== 'open' && _jsx("span", { className: `task-state s-${t.status}`, children: tr(STATUS[t.status]) }), t.status === 'doing' && t.assignee === me.id && _jsx("span", { className: "task-state s-doing", children: tr('In progress') })] })] }), t.status === 'pending' && t.assignee === me.id && (_jsxs("span", { className: "task-answer", children: [_jsx("button", { type: "button", className: "btn btn-main", onClick: () => patch(t, { status: 'open' }, 'Accepted'), children: tr('Accept') }), _jsx("button", { type: "button", className: "btn", onClick: () => setView(t.id), children: tr('Decline') })] }))] }, t.id));
    };
    return (_jsxs("aside", { ref: box, className: "tasks-panel", "aria-label": "Tasks", style: { '--tasks-w': `${Math.min(tw, 720)}px` }, children: [_jsx("span", { className: "tasks-grip", onPointerDown: drag, onDoubleClick: () => { setTw(TW); keepW(TW); }, title: "Drag to widen, double-click to reset" }), _jsxs("div", { className: "tasks-head", children: [_jsx("strong", { children: tr('Tasks') }), _jsx("button", { type: "button", className: `round${cal ? ' on' : ''}`, onClick: flipCal, "aria-label": cal ? 'Hide calendar' : 'Show calendar', title: cal ? 'Hide calendar' : 'Show calendar', children: I.calendar }), _jsx("button", { type: "button", className: "round", onClick: () => setEdit(true), "aria-label": "New task", title: "New task", children: I.plus }), _jsx("button", { type: "button", className: "round", onClick: onClose, "aria-label": "Close", title: "Close", children: I.x })] }), _jsxs(Lens, { as: "nav", className: `tabs tasks-tabs${tabsDown ? ' at-bottom' : ''}`, dep: tab, children: [_jsx("button", { type: "button", className: tab === 'all' ? 'on' : '', onClick: () => pickTab('all'), children: tr('All') }), _jsxs("button", { type: "button", className: tab === 'mine' ? 'on' : '', onClick: () => pickTab('mine'), children: [tr('For me'), forMe.length > 0 && _jsx("small", { children: forMe.length })] }), _jsx("button", { type: "button", className: tab === 'given' ? 'on' : '', onClick: () => pickTab('given'), children: tr('Given') }), _jsx("button", { type: "button", className: tab === 'done' ? 'on' : '', onClick: () => pickTab('done'), children: tr('Done') }), _jsx("button", { type: "button", className: tab === 'reminders' ? 'on' : '', onClick: () => pickTab('reminders'), children: tr('Reminders') })] }), _jsxs("div", { className: "tasks-list", ...onSwipe, children: [tab === 'all' && (_jsxs(_Fragment, { children: [asks.length > 0 && _jsx("p", { className: "tasks-label", children: tr('Waiting for your answer') }), asks.map(row), asks.length > 0 && open.length > 0 && _jsx("p", { className: "tasks-label", children: tr('Open') }), open.map(row), done.length > 0 && _jsx("p", { className: "tasks-label", children: tr('Done') }), done.map(row), !tasks.length && _jsx(Empty, { text: "Nothing on your list.", onNew: () => setEdit(true) })] })), tab === 'mine' && (_jsxs(_Fragment, { children: [asks.length > 0 && _jsx("p", { className: "tasks-label", children: tr('Waiting for your answer') }), asks.map(row), asks.length > 0 && todo.length > 0 && _jsx("p", { className: "tasks-label", children: tr('To do') }), todo.map(row), !forMe.length && _jsx(Empty, { text: "Nothing on your list.", onNew: () => setEdit(true) })] })), tab === 'given' && (given.length ? given.map(row) : _jsx(Empty, { text: "Tasks you give to others show here, with their answer.", onNew: () => setEdit(true) })), tab === 'done' && (done.length ? done.map(row) : _jsx("p", { className: "tasks-empty muted", children: tr('Finished tasks show here.') })), tab === 'reminders' && _jsx(RemindersList, { me: me, rooms: rooms, titleOf: titleOf, onOpen: onOpenChat, toast: toast })] }), cal && (_jsx("div", { className: "tasks-cal", children: _jsx(TasksCalendar, { me: me, tasks: tasks, rooms: rooms, titleOf: titleOf, onTask: setView, onOpenChat: onOpenChat }) })), edit && _jsx(TaskForm, { me: me, contacts: contacts, people: people, initial: edit === true ? null : edit, toast: toast, onClose: () => setEdit(null), onSaved: (t) => { setTasks((list) => [t, ...list.filter((x) => x.id !== t.id)]); setEdit(null); if (tab !== 'all')
                    pickTab(t.assignee === me.id ? 'mine' : 'given'); } }), shown && _jsx(TaskView, { t: shown, me: me, person: person, onClose: () => setView(null), patch: patch, toast: toast, onEdit: () => { setEdit(shown); setView(null); }, onDelete: async () => {
                    if (!window.confirm(tr('Delete this task?')))
                        return;
                    const { error } = await supabase.from('roar_tasks').delete().eq('id', shown.id);
                    if (error) {
                        toast(errText(error));
                        return;
                    }
                    setTasks((list) => list.filter((x) => x.id !== shown.id));
                    setView(null);
                    toast('Deleted');
                } })] }));
}
function Empty({ text, onNew }) {
    return (_jsxs("div", { className: "tasks-empty", children: [_jsx("span", { className: "tasks-empty-ico", children: I.tasks }), _jsx("p", { className: "muted", children: tr(text) }), _jsxs("button", { type: "button", className: "btn btn-main", onClick: onNew, children: [I.plus, " ", tr('New task')] })] }));
}
/* new task, or changing one you gave: title, who it is for (you or a contact), date, priority, notes */
function TaskForm({ me, contacts, people, initial, onClose, onSaved, toast }) {
    const [title, setTitle] = useState(initial?.title || '');
    const [who, setWho] = useState(initial?.assignee || me.id);
    const [due, setDue] = useState(initial?.due || '');
    const [priority, setPriority] = useState(initial?.priority || 'normal');
    const [notes, setNotes] = useState(initial?.notes || '');
    const [q, setQ] = useState('');
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);
    const list = useMemo(() => {
        const s = q.trim();
        return contacts.filter((p) => !s || foldHas(nameOf(p), s) || foldHas(p.username, s));
    }, [contacts, q]);
    const picked = who === me.id ? me : people[who] || contacts.find((p) => p.id === who);
    const save = async () => {
        if (!title.trim()) {
            setErr(tr('Give the task a title.'));
            return;
        }
        setBusy(true);
        setErr('');
        const row = { title: title.trim(), assignee: who, due: due || null, priority, notes: notes.trim() };
        const { data, error } = initial?.id
            ? await supabase.from('roar_tasks').update(row).eq('id', initial.id).select(COLS).single()
            : await supabase.from('roar_tasks').insert(row).select(COLS).single();
        setBusy(false);
        if (error) {
            setErr(errText(error));
            return;
        }
        toast(initial?.id ? 'Saved' : who === me.id ? 'Added to your tasks' : `Sent to ${nameOf(picked)}: waiting for an answer`);
        onSaved(data);
    };
    return (_jsxs(Modal, { title: initial?.id ? 'Change task' : 'New task', onClose: onClose, foot: _jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn", onClick: onClose, children: "Cancel" }), _jsx("button", { type: "button", className: "btn btn-main", onClick: save, disabled: busy, children: busy ? '…' : initial?.id ? 'Save' : who === me.id ? 'Add task' : 'Send task' })] }), children: [_jsxs("label", { className: "field", children: [_jsx("span", { children: "Task" }), _jsx("input", { className: "input", autoFocus: true, value: title, maxLength: 300, onChange: (e) => setTitle(e.target.value), onKeyDown: (e) => { if (e.key === 'Enter')
                            save(); }, placeholder: "e.g. Book the lens for Friday" })] }), _jsxs("div", { className: "field", children: [_jsx("span", { children: "For" }), _jsxs("div", { className: "task-for", children: [_jsxs("button", { type: "button", className: `task-pick${who === me.id ? ' on' : ''}`, onClick: () => setWho(me.id), children: [_jsx(Avatar, { src: me.avatar_url, name: nameOf(me), size: 26 }), _jsx("span", { children: tr('Me') })] }), picked && who !== me.id && _jsxs("button", { type: "button", className: "task-pick on", children: [_jsx(Avatar, { src: picked.avatar_url, name: nameOf(picked), size: 26 }), _jsx("span", { children: nameOf(picked) })] })] }), contacts.length > 6 && _jsxs("label", { className: "search task-search", children: [I.search, _jsx("input", { value: q, onChange: (e) => setQ(e.target.value), placeholder: "Find in your contacts" })] }), _jsxs("div", { className: "people task-people", children: [list.map((p) => (_jsxs("button", { type: "button", className: "person", onClick: () => setWho(p.id), children: [_jsx(Avatar, { src: p.avatar_url, name: nameOf(p), size: 34 }), _jsxs("span", { className: "person-text", children: [_jsx("b", { children: nameOf(p) }), _jsxs("small", { children: ["@", p.username] })] }), _jsx("span", { className: `tick${who === p.id ? ' on' : ''}` })] }, p.id))), !contacts.length && _jsx("p", { className: "muted small-note", children: tr('Your contacts are the people you share a chat with. Start a chat to give someone a task.') })] }), who !== me.id && _jsx("small", { className: "muted small-note", children: tr('They get it as a request and can accept or decline it.') })] }), _jsxs("div", { className: "task-row2", children: [_jsxs("label", { className: "field", children: [_jsx("span", { children: "Due" }), _jsx("input", { className: "input", type: "date", value: due, onChange: (e) => setDue(e.target.value) })] }), _jsxs("div", { className: "field", children: [_jsx("span", { children: "Priority" }), _jsx(Lens, { className: "tabs", dep: priority, children: PRIORITY.map(([v, l]) => _jsx("button", { type: "button", className: priority === v ? 'on' : '', onClick: () => setPriority(v), children: tr(l) }, v)) })] })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Notes" }), _jsx("textarea", { className: "input task-notes", value: notes, maxLength: 4000, onChange: (e) => setNotes(e.target.value), placeholder: "Anything they should know" })] }), err && _jsx("p", { className: "auth-err", children: err })] }));
}
/* one task: who to whom, its answer and progress, the checklist, and what each side may do */
function TaskView({ t, me, person, onClose, patch, onEdit, onDelete, toast }) {
    const giver = t.created_by === me.id;
    const taker = t.assignee === me.id;
    const from = person(t.created_by), to = person(t.assignee);
    const subs = Array.isArray(t.subtasks) ? t.subtasks : [];
    const [sub, setSub] = useState('');
    const [declining, setDeclining] = useState(false);
    const [why, setWhy] = useState('');
    const setSubs = (next) => patch(t, { subtasks: next });
    const canWork = (giver || taker) && (t.status === 'open' || t.status === 'doing' || t.status === 'done');
    return (_jsx(Modal, { title: tr('Task'), onClose: onClose, foot: giver ? _jsxs(_Fragment, { children: [_jsxs("button", { type: "button", className: "btn btn-danger", onClick: onDelete, children: [I.trash, " ", tr('Delete')] }), _jsxs("button", { type: "button", className: "btn", onClick: onEdit, children: [I.edit, " ", tr(t.status === 'declined' ? 'Give to someone else' : 'Change')] })] }) : null, children: _jsxs("div", { className: "task-view", children: [_jsxs("h3", { className: t.status === 'done' ? 'done' : '', children: [t.priority === 'high' && _jsx("i", { className: "task-hi", children: "!" }), t.title] }), _jsxs("p", { className: "task-people-line", children: [_jsxs("span", { className: "task-who", children: [_jsx(Avatar, { src: from?.avatar_url, name: nameOf(from), size: 22 }), giver ? tr('You') : nameOf(from)] }), _jsx("span", { className: "muted", children: "\u2192" }), _jsxs("span", { className: "task-who", children: [_jsx(Avatar, { src: to?.avatar_url, name: nameOf(to), size: 22 }), taker ? tr('You') : nameOf(to)] }), _jsx("span", { className: `task-state s-${t.status}`, children: tr(STATUS[t.status]) })] }), (t.due || t.priority !== 'normal') && (_jsxs("p", { className: "task-meta", children: [t.due && _jsxs("span", { className: `task-due${overdue(t) ? ' late' : ''}`, children: [I.calendar, dueText(t.due)] }), t.priority !== 'normal' && _jsx("span", { children: tr(t.priority === 'high' ? 'High priority' : 'Low priority') })] })), t.notes && _jsx("p", { className: "task-notes-text", children: _jsx(NoteText, { text: t.notes }) }), t.status === 'declined' && t.decline_note && _jsxs("p", { className: "task-declined", children: ["\u201C", t.decline_note, "\u201D"] }), t.status === 'pending' && taker && !declining && (_jsxs("div", { className: "task-acts", children: [_jsx("button", { type: "button", className: "btn btn-main", onClick: () => patch(t, { status: 'open' }, 'Accepted'), children: tr('Accept') }), _jsx("button", { type: "button", className: "btn", onClick: () => setDeclining(true), children: tr('Decline') })] })), declining && (_jsxs("div", { className: "task-decline", children: [_jsx("textarea", { className: "input", autoFocus: true, value: why, maxLength: 500, onChange: (e) => setWhy(e.target.value), placeholder: tr('Why, if you like (they will see it)') }), _jsxs("div", { className: "task-acts", children: [_jsx("button", { type: "button", className: "btn", onClick: () => setDeclining(false), children: tr('Back') }), _jsx("button", { type: "button", className: "btn btn-danger", onClick: async () => { if (await patch(t, { status: 'declined', decline_note: why.trim() }, 'Declined'))
                                        onClose(); }, children: tr('Decline task') })] })] })), t.status === 'pending' && giver && !taker && _jsx("p", { className: "muted", children: tr('Waiting for them to accept it.') }), canWork && (_jsx(Lens, { className: "tabs task-status", dep: t.status, children: ['open', 'doing', 'done'].map((s) => _jsx("button", { type: "button", className: t.status === s ? 'on' : '', onClick: () => t.status !== s && patch(t, { status: s }), children: tr(STATUS[s]) }, s)) })), (canWork || subs.length > 0) && (_jsxs("div", { className: "task-subs", children: [_jsx("span", { className: "tasks-label", children: tr('Checklist') }), subs.map((s, i) => (_jsxs("div", { className: `task-sub${s.done ? ' done' : ''}`, children: [_jsx("button", { type: "button", className: `task-check small${s.done ? ' on' : ''}`, disabled: !canWork, onClick: () => setSubs(subs.map((x, j) => (j === i ? { ...x, done: !x.done } : x))), "aria-label": "Tick" }), _jsx("span", { children: s.text }), canWork && _jsx("button", { type: "button", className: "round tiny", onClick: () => setSubs(subs.filter((_, j) => j !== i)), "aria-label": "Remove", children: I.x })] }, i))), canWork && (_jsx("input", { className: "input task-sub-in", value: sub, maxLength: 200, placeholder: tr('Add a step and press Enter'), onChange: (e) => setSub(e.target.value), onKeyDown: (e) => { if (e.key === 'Enter' && sub.trim()) {
                                if (subs.length >= 50) {
                                    toast('That is a long list already');
                                    return;
                                }
                                setSubs([...subs, { text: sub.trim(), done: false }]);
                                setSub('');
                            } } }))] }))] }) }));
}
