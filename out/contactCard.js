import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useRef, useState } from 'react';
import { batteryText } from './battery.js';
import { errText, lastSeenText, nameOf, onlineNow, dotOf, statusOf, supabase } from './lib.js';
import { Avatar, CropModal, I, Modal } from './ui.js';
import { inviteLink } from './invite.js';
import { report } from './report.js';
import { HubMemberBox } from './hub.js';
/* A contact's card (Alex, 21 Oct, like the iPhone's Contacts): a tap on someone in Contacts opens it. The big
   picture and the name, round Message · Call · Video, then what we know: the username, their bio, my note for them,
   Share Contact and Add to Favourites, and Block Contact on its own. Edit (top right) is Edit Contact: my own name,
   photo and note for them, which only I see. */
export function ContactCard({ me, person: p, fav, onFav, blocked, onBlocks, onMessage, onCall, onClose, loadPeople, toast, onAddBook, onEdit }) {
    // Edit turns the card itself into the form (Alex, 21 Oct): my name for them, my note, my photo; Done saves
    const [editing, setEditing] = useState(false);
    const [nick, setNick] = useState('');
    const [note, setNote] = useState('');
    const [saving, setSaving] = useState(false);
    const startEdit = () => { setNick(p.nickname || ''); setNote(noteHere); setErr(''); setEditing(true); };
    const saveEdit = async () => {
        setSaving(true);
        setErr('');
        const { error } = await supabase.from('roar_contacts').upsert({ owner: me.id, person: p.id, nickname: nick.trim(), note: note.trim(), updated_at: new Date().toISOString() });
        setSaving(false);
        if (error) {
            setErr(errText(error));
            return;
        }
        setEditing(false);
        setNoteHere(note.trim());
        loadPeople([p.id]);
        toast('Saved, only you see it');
    };
    const [cropFile, setCropFile] = useState(null);
    const [err, setErr] = useState('');
    const picRef = useRef(null);
    const name = nameOf(p);
    // copy that works inside the iPhone app too (Alex, 19 Nov: "the link does nothing, at least tell me it copied"):
    // the clipboard, else a hidden field and the old copy command; the notice says what happened
    const copy = async (text, done) => {
        try {
            await navigator.clipboard.writeText(text);
            toast(done);
            return;
        }
        catch { /* not allowed here */ }
        try {
            const t = document.createElement('textarea');
            t.value = text;
            t.setAttribute('readonly', '');
            t.style.position = 'fixed';
            t.style.opacity = '0';
            document.body.appendChild(t);
            t.select();
            const ok = document.execCommand('copy');
            t.remove();
            toast(ok ? done : text);
        }
        catch {
            toast(text);
        }
    };
    const link = () => inviteLink(p.username);
    // Share Contact: the phone's share sheet where there is one; where it fails or is missing, the link is copied
    const share = async () => {
        const url = link();
        if (navigator.share) {
            try {
                await navigator.share({ title: name, text: `${name} on RoarMe (@${p.username})`, url });
                return;
            }
            catch (e) {
                if (e?.name === 'AbortError')
                    return;
            }
        }
        copy(url, 'Contact link copied');
    };
    // my notes for them are written straight in the card (Alex, 19 Nov: "no Edit needed to write the notes"), kept
    // when the field lets go
    const [noteHere, setNoteHere] = useState(p.my_note || '');
    const saveNote = async () => {
        const v = noteHere.trim();
        if (v === (p.my_note || '').trim())
            return;
        const { error } = await supabase.from('roar_contacts').upsert({ owner: me.id, person: p.id, note: v, updated_at: new Date().toISOString() });
        if (error) {
            setErr(errText(error));
            return;
        }
        loadPeople([p.id]);
        toast('Notes saved, only you see them');
    };
    const block = async () => {
        setErr('');
        if (blocked) {
            const { error } = await supabase.from('roar_blocks').delete().eq('blocker', me.id).eq('blocked', p.id);
            if (error)
                setErr(errText(error));
            else {
                onBlocks();
                toast(`${name} unblocked`);
            }
            return;
        }
        if (!window.confirm(`Block ${name}? They will not be able to message or call you, or add you to groups.`))
            return;
        const { error } = await supabase.from('roar_blocks').insert({ blocker: me.id, blocked: p.id });
        if (error)
            setErr(errText(error));
        else {
            onBlocks();
            toast(`${name} blocked`);
        }
    };
    // my own photo for them, which only I see (the same as in a chat's card)
    const pickPic = async (file) => {
        setCropFile(null);
        if (!file)
            return;
        try {
            const path = `${me.id}/contact-${p.id}-${Date.now()}.jpg`;
            const up = await supabase.storage.from('roar-avatars').upload(path, file, { contentType: 'image/jpeg' });
            if (up.error)
                throw up.error;
            const url = supabase.storage.from('roar-avatars').getPublicUrl(path).data.publicUrl;
            const { error } = await supabase.from('roar_contacts').upsert({ owner: me.id, person: p.id, photo_url: url, updated_at: new Date().toISOString() });
            if (error)
                throw error;
            loadPeople([p.id]);
            toast('Photo set, only you see it');
        }
        catch (e) {
            setErr(errText(e));
        }
    };
    const dropMyPhoto = async () => {
        const { error } = await supabase.from('roar_contacts').update({ photo_url: '' }).eq('owner', me.id).eq('person', p.id);
        if (error)
            setErr(errText(error));
        else {
            loadPeople([p.id]);
            toast('Your photo for them is gone');
        }
    };
    return (_jsxs(Modal, { title: "", onClose: onClose, page: true, back: true, children: [_jsxs("div", { className: "cc", children: [_jsx("div", { className: "cc-top", children: editing
                            ? _jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "pill-btn", onClick: () => setEditing(false), children: "Cancel" }), _jsx("button", { type: "button", className: "pill-btn cc-done", disabled: saving, onClick: saveEdit, children: saving ? '…' : 'Done' })] })
                            : _jsx("button", { type: "button", className: "pill-btn", onClick: onEdit || startEdit, children: "Edit" }) }), editing ? (_jsxs("button", { type: "button", className: "cc-pic", onClick: () => picRef.current?.click(), title: "Set a photo for them, only you see it", children: [_jsx(Avatar, { src: p.avatar_url, name: nick.trim() || name, size: 96 }), _jsx("span", { className: "pf-pic-cam", children: I.camera })] })) : _jsx(Avatar, { src: p.avatar_url, name: name, size: 96, online: dotOf(p) }), editing && p.my_photo && _jsx("button", { type: "button", className: "link cc-own", onClick: dropMyPhoto, children: "Use their own photo" }), editing
                        ? _jsx("input", { className: "cc-name cc-name-in", value: nick, onChange: (e) => setNick(e.target.value), placeholder: p.real_name || `@${p.username}`, maxLength: 60, autoFocus: true, "aria-label": "Name" })
                        : _jsx("h2", { className: "cc-name", children: name }), _jsx("p", { className: "cc-sub", children: [statusOf(p), lastSeenText(p), batteryText(p)].filter(Boolean).join(' · ') || `@${p.username}` }), p.nickname && _jsx("p", { className: "cc-sub cc-real", children: `Their name: ${p.real_name || `@${p.username}`}` }), _jsxs("div", { className: "cc-acts", children: [_jsx("button", { type: "button", onClick: onMessage, "aria-label": "Message", title: "Message", children: I.chats }), _jsx("button", { type: "button", onClick: () => onCall(false), "aria-label": "Call", title: "Call", children: I.phone }), _jsx("button", { type: "button", onClick: () => onCall(true), "aria-label": "Video call", title: "Video call", children: I.video }), _jsx("button", { type: "button", onClick: () => copy(link(), 'Contact link copied'), "aria-label": "Copy Link", title: "Copy Link", children: I.link })] }), _jsxs("div", { className: "cc-card", children: [_jsxs("button", { type: "button", className: "cc-row", onClick: () => copy(`@${p.username}`, 'Username copied'), children: [_jsx("small", { children: "username" }), _jsxs("span", { children: ["@", p.username] }), _jsx("i", { children: I.copy })] }), p.bio && _jsxs("div", { className: "cc-row", children: [_jsx("small", { children: "bio" }), _jsx("span", { className: "cc-text", children: p.bio })] })] }), editing ? (_jsxs("label", { className: "cc-card cc-notes", children: [_jsx("small", { children: "Notes" }), _jsx("textarea", { className: "cc-note-in", rows: 3, value: note, onChange: (e) => setNote(e.target.value), placeholder: "Where you met, what they do, anything", maxLength: 500 })] })) : (_jsxs("label", { className: "cc-card cc-notes", children: [_jsx("small", { children: "Notes" }), _jsx("textarea", { className: "cc-note-in", rows: 2, value: noteHere, onChange: (e) => setNoteHere(e.target.value), onBlur: saveNote, placeholder: "Add notes, only you see them", maxLength: 500 })] })), editing && _jsx("p", { className: "muted cc-hint", children: "Only you see these. They keep their own name and photo for everyone else." }), _jsx(HubMemberBox, { me: me, personId: p.id, toast: toast }), _jsxs("div", { className: "cc-card", children: [onAddBook && _jsx("button", { type: "button", className: "cc-row cc-link", onClick: onAddBook, children: "Add to Contacts" }), _jsx("button", { type: "button", className: "cc-row cc-link", onClick: share, children: "Share Contact" }), _jsx("button", { type: "button", className: "cc-row cc-link", onClick: onFav, children: fav ? 'Remove from Favourites' : 'Add to Favourites' })] }), _jsxs("div", { className: "cc-card", children: [_jsx("button", { type: "button", className: "cc-row cc-link danger", onClick: block, children: blocked ? 'Unblock Contact' : 'Block Contact' }), _jsx("button", { type: "button", className: "cc-row cc-link danger", onClick: () => report({ person: p }), children: "Report Contact" })] }), err && _jsx("p", { className: "auth-err", children: err })] }), _jsx("input", { ref: picRef, type: "file", accept: "image/*", hidden: true, onChange: (e) => { setCropFile(e.target.files?.[0] || null); e.target.value = ''; } }), cropFile && _jsx(CropModal, { file: cropFile, title: `Your photo for ${name}`, onDone: pickPic, onClose: () => setCropFile(null) })] }));
}
/* Edit Contact (Alex, 19 Oct): my own name, photo and note for someone, which only I see; they never know */
export function ContactEdit({ me, other, onClose, onSaved, onPhoto, onDropPhoto, blocked, onBlock }) {
    const [name, setName] = useState(other.nickname || '');
    const [note, setNote] = useState(other.my_note || '');
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const save = async () => {
        setBusy(true);
        setErr('');
        const { error } = await supabase.from('roar_contacts').upsert({ owner: me.id, person: other.id, nickname: name.trim(), note: note.trim(), updated_at: new Date().toISOString() });
        setBusy(false);
        if (error)
            setErr(errText(error));
        else
            onSaved();
    };
    const shown = name.trim() || other.real_name || other.username;
    const first = shown.split(/\s+/)[0];
    const clear = async () => {
        setBusy(true);
        setErr('');
        const { error } = await supabase.from('roar_contacts').upsert({ owner: me.id, person: other.id, nickname: '', note: '', updated_at: new Date().toISOString() });
        setBusy(false);
        if (error)
            setErr(errText(error));
        else
            onSaved();
    };
    // laid out as a page of its own (Alex, 12 Nov, from a picture): close and the tick at the top, the picture, the name,
    // the note, then what can be done with the picture
    return (_jsx(Modal, { title: "Edit Contact", onClose: onClose, children: _jsxs("div", { className: "ce ce2", children: [_jsxs("div", { className: "ce2-top", children: [_jsx("button", { type: "button", className: "round", onClick: onClose, "aria-label": "Cancel", children: I.x }), _jsx("button", { type: "button", className: "round send ready ce2-ok", disabled: busy, onClick: save, "aria-label": "Save", children: I.check })] }), _jsx("span", { className: "ce2-pic", children: _jsx(Avatar, { src: other.avatar_url, name: shown, size: 104 }) }), _jsx("div", { className: "ce2-card", children: _jsx("input", { className: "ce2-in", value: name, onChange: (e) => setName(e.target.value), placeholder: other.real_name || `@${other.username}`, maxLength: 60, "aria-label": "Name" }) }), _jsx("div", { className: "ce2-card", children: _jsx("textarea", { className: "ce2-in", rows: 2, value: note, onChange: (e) => setNote(e.target.value), placeholder: "Add Notes", maxLength: 500, "aria-label": "Note" }) }), _jsx("p", { className: "ce2-hint", children: "Notes are only visible to you." }), _jsxs("div", { className: "ce2-card", children: [_jsxs("button", { type: "button", className: "ce2-row", onClick: onPhoto, children: [I.camera, _jsx("span", { children: `Set Photo for ${first}` })] }), other.my_photo && _jsxs("button", { type: "button", className: "ce2-row", onClick: () => { onDropPhoto(); onClose(); }, children: [I.image, _jsx("span", { children: "Use Their Own Photo" })] })] }), _jsx("p", { className: "ce2-hint", children: `You can replace ${first}'s photo with another photo that only you will see.` }), (other.nickname || other.my_note) && (_jsx("div", { className: "ce2-card", children: _jsx("button", { type: "button", className: "ce2-row danger", disabled: busy, onClick: clear, children: _jsx("span", { children: "Remove My Name and Note" }) }) })), onBlock && (_jsxs("div", { className: "ce2-card", children: [_jsx("button", { type: "button", className: "ce2-row danger", onClick: onBlock, children: _jsx("span", { children: blocked ? 'Unblock' : 'Block' }) }), _jsx("button", { type: "button", className: "ce2-row danger", onClick: () => { onClose(); report({ person: other }); }, children: _jsx("span", { children: "Report" }) })] })), err && _jsx("p", { className: "auth-err", children: err })] }) }));
}
