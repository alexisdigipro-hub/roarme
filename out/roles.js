import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from 'react';
import { Avatar, I, Modal } from './ui.js';
import { errText, nameOf, supabase } from './lib.js';
/* Roles for @mentions, as Slack's user groups (Alex, 20 Oct): a group's role has a name and its people, and @name in a
   message reaches all of them, even with the chat muted (supabase/mentions.sql). Beside them @all (everyone in the
   chat) and @here (who is in RoarMe right now). A group's admins make the roles. */
export const SPECIAL = ['all', 'everyone', 'channel', 'here'];
export const roleName = (v) => String(v || '').toLowerCase().replace(/^@/, '').replace(/[^\p{L}\p{N}_]/gu, '').slice(0, 24);
// the words after @ in a text, small letters
export const mentionWords = (body) => [...String(body || '').matchAll(/(?:^|[^\p{L}\p{N}_@])@([\p{L}\p{N}_]{2,24})/gu)].map((x) => x[1].toLowerCase());
// does this text reach me: @all, @here, my @username or a role I am in
export const mentionsMe = (body, me, roles = []) => {
    if (!body || !String(body).includes('@'))
        return false;
    return mentionWords(body).some((w) => SPECIAL.includes(w) || w === me.username || roles.some((g) => g.name === w && g.user_ids.includes(me.id)));
};
export const canEditRoles = (room) => room.kind === 'group' && room.role === 'admin';
export function RolesWindow({ room, roles, people, me, onClose, toast }) {
    const can = canEditRoles(room);
    const [edit, setEdit] = useState(null); // null, 'new' or a role
    const [name, setName] = useState('');
    const [ids, setIds] = useState([]);
    const [busy, setBusy] = useState(false);
    const [fail, setFail] = useState('');
    const members = (room.members || []).map((id) => (id === me.id ? me : people[id])).filter(Boolean);
    const open = (g) => { setEdit(g || 'new'); setName(g ? g.name : ''); setIds(g ? g.user_ids.filter((u) => (room.members || []).includes(u)) : []); setFail(''); };
    const taken = roles.some((g) => g.name === name && g.id !== edit?.id);
    const err = name.length < 2 ? 'At least 2 letters' : SPECIAL.includes(name) ? `@${name} is taken by RoarMe` : taken ? 'There is a role with this name' : !ids.length ? 'Pick its people' : '';
    const save = async () => {
        if (err || busy)
            return;
        setBusy(true);
        setFail('');
        const { error } = edit === 'new'
            ? await supabase.from('roar_roles').insert({ room_id: room.room_id, name, user_ids: ids })
            : await supabase.from('roar_roles').update({ name, user_ids: ids }).eq('id', edit.id);
        setBusy(false);
        if (error) {
            setFail(errText(error));
            return;
        }
        toast(edit === 'new' ? `@${name} added` : 'Saved');
        setEdit(null);
    };
    const remove = async (g) => {
        if (!window.confirm(`Delete the role @${g.name}?`))
            return;
        const { error } = await supabase.from('roar_roles').delete().eq('id', g.id);
        if (error)
            toast(errText(error));
        else
            toast('Deleted');
    };
    if (edit) {
        return (_jsxs(Modal, { title: edit === 'new' ? 'New Role' : `@${edit.name}`, onClose: () => setEdit(null), foot: _jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn", onClick: () => setEdit(null), children: "Cancel" }), _jsx("button", { type: "button", className: "btn btn-main", disabled: !!err || busy, onClick: save, children: err || (busy ? '…' : 'Save') })] }), children: [_jsxs("label", { className: "role-name", children: [_jsx("span", { children: "@" }), _jsx("input", { autoFocus: true, value: name, onChange: (e) => setName(roleName(e.target.value)), placeholder: "montage", maxLength: 24 })] }), _jsx("p", { className: "muted role-hint", children: "Small letters, numbers and _ . Greek works too, e.g. @\u03BC\u03BF\u03BD\u03C4\u03AC\u03B6" }), _jsx("div", { className: "people role-people", children: members.map((p) => {
                        const on = ids.includes(p.id);
                        return (_jsxs("button", { type: "button", className: `person${on ? ' on' : ''}`, onClick: () => setIds((l) => (on ? l.filter((x) => x !== p.id) : [...l, p.id])), children: [_jsx(Avatar, { src: p.avatar_url, name: nameOf(p), size: 34 }), _jsxs("span", { className: "person-text", children: [_jsx("b", { children: p.id === me.id ? 'You' : nameOf(p) }), _jsxs("small", { children: ["@", p.username] })] }), _jsx("span", { className: `tick${on ? ' on' : ''}` })] }, p.id));
                    }) }), fail && _jsx("p", { className: "sch-err", children: fail })] }));
    }
    return (_jsxs(Modal, { title: "Roles", onClose: onClose, foot: can ? _jsxs("button", { type: "button", className: "btn btn-main", onClick: () => open(null), children: [I.plus, _jsx("span", { children: "New Role" })] }) : null, children: [_jsx("p", { className: "muted role-hint", children: "Write @ and a role in a message and everyone in it is told, even with the chat muted. Also @all for everyone here, @here for who is online now." }), !roles.length && _jsx("p", { className: "empty", children: can ? 'No roles yet. Make one, e.g. @montage or @production.' : 'No roles yet. The group\'s admins make them.' }), _jsx("div", { className: "people", children: roles.map((g) => {
                    const ppl = g.user_ids.map((u) => (u === me.id ? me : people[u])).filter(Boolean);
                    return (_jsxs("div", { className: "person role-row", children: [_jsx("span", { className: "role-at", children: "@" }), _jsxs("span", { className: "person-text", children: [_jsxs("b", { children: ["@", g.name] }), _jsxs("small", { children: [ppl.length === 1 ? '1 person' : `${ppl.length} people`, " \u00B7 ", ppl.slice(0, 4).map((p) => (p.id === me.id ? 'You' : nameOf(p))).join(', '), ppl.length > 4 ? '…' : ''] })] }), can && (_jsxs("span", { className: "smsg-acts", children: [_jsx("button", { type: "button", className: "round", onClick: () => open(g), "aria-label": "Edit", title: "Edit", children: I.edit }), _jsx("button", { type: "button", className: "round danger", onClick: () => remove(g), "aria-label": "Delete", title: "Delete", children: I.trash })] }))] }, g.id));
                }) })] }));
}
