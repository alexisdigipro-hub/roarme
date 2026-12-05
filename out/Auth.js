import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { accounts, addingAccount, cancelAdd } from './accounts.js';
import { USERNAME_RE, appUrl, cleanUsername, errText, supabase } from './lib.js';
import { Wordmark } from './ui.js';
import { pendingInvite } from './invite.js';
import { COUNTRIES, PhoneField, authProviders, smsErr, toE164, usePhoneAuth } from './phone.js';
import { useAuthBg } from './authBg.js';
import { LegalDoc, legalTitle } from './legal.js';
import { QrSignIn } from './qrLogin.js';
import { inApp, onPhone } from './push.js';
// the signs inside the fields (Alex, 21 Nov): an envelope, and the eye that shows or hides the password
const MAIL_I = _jsxs("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [_jsx("rect", { x: "3", y: "5", width: "18", height: "14", rx: "3" }), _jsx("path", { d: "m4 7 8 6 8-6" })] });
const EYE_I = _jsxs("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [_jsx("path", { d: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" }), _jsx("circle", { cx: "12", cy: "12", r: "3" })] });
const EYE_OFF_I = _jsxs("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [_jsx("path", { d: "M3 3l18 18" }), _jsx("path", { d: "M10.6 6.1A9.6 9.6 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3 3.7M6.6 7.6A16.8 16.8 0 0 0 2.5 12S6 18 12 18a9 9 0 0 0 4-.9" }), _jsx("path", { d: "M9.9 9.9a3 3 0 0 0 4.2 4.2" })] });
function PwField({ label, value, onChange, autoComplete, placeholder = 'Password' }) {
    const [shown, setShown] = useState(false);
    return (_jsxs("label", { className: "field", children: [_jsx("span", { children: label }), _jsx("input", { className: "input", type: shown ? 'text' : 'password', autoComplete: autoComplete, required: true, value: value, onChange: onChange, placeholder: placeholder, autoCapitalize: "off", autoCorrect: "off", spellCheck: false }), _jsx("button", { type: "button", className: "lgx-ico", "aria-label": shown ? 'Hide password' : 'Show password', onClick: () => setShown((v) => !v), children: shown ? EYE_I : EYE_OFF_I })] }));
}
function Brand() {
    return (_jsx("div", { className: "brand", children: _jsx(Wordmark, { by: true }) }));
}
/* Sign in with a phone number (Alex, 14 Nov: "the main way, with email only an option for some"): the number, then the
   6-digit code from the SMS; the same two steps sign in and sign up. Shown first only while Supabase's phone sign-in is on. */
// Sign in with Apple and Google (Alex, 2 Dec, B of https://claude.ai/artifact/C9UspjfDywhr6NucRN7pbb): under Sign in,
// side by side; each shows only while Supabase has that way in turned on
const APPLE_I = _jsx("svg", { width: "18", height: "20", viewBox: "0 0 17 20", "aria-hidden": "true", children: _jsx("path", { fill: "currentColor", d: "M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9C3.6 4.8 2 5.8 1.1 7.4c-1.8 3.2-.5 7.9 1.3 10.5.9 1.3 1.9 2.7 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.6 1-1.4 1.4-2.9 1.4-3-.1 0-2.7-1-2.7-4.3zM11.6 3c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z" }) });
const GOOGLE_I = _jsxs("svg", { width: "19", height: "19", viewBox: "0 0 48 48", "aria-hidden": "true", children: [_jsx("path", { fill: "#FFC107", d: "M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" }), _jsx("path", { fill: "#FF3D00", d: "M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" }), _jsx("path", { fill: "#4CAF50", d: "M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" }), _jsx("path", { fill: "#1976D2", d: "M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" })] });
// in the apps too (Alex, 2 Dec: "both everywhere, the app too"): the iPhone app asks Apple natively and opens Google in
// the system's browser sheet (mobile/ios-app/RoarAuth.swift); the computer apps open both in the computer's browser
// (desktop/main.js roar:oauth); either way Supabase comes back to roarme://auth-callback with the session
const QR_I = _jsxs("svg", { width: "17", height: "17", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round", "aria-hidden": "true", children: [_jsx("rect", { x: "3.5", y: "3.5", width: "6.5", height: "6.5", rx: "1.5" }), _jsx("rect", { x: "14", y: "3.5", width: "6.5", height: "6.5", rx: "1.5" }), _jsx("rect", { x: "3.5", y: "14", width: "6.5", height: "6.5", rx: "1.5" }), _jsx("path", { d: "M14 14h2.5v2.5M20.5 14v.01M14 20.5h.01M17.5 20.5h3v-3" })] });
const CALLBACK = 'roarme://auth-callback';
const iosAuth = (m, args) => { const C = window.Capacitor; return C?.Plugins?.RoarAuth?.[m]?.(args) || C?.nativePromise?.('RoarAuth', m, args); };
const iosAuthOn = () => !!window.Capacitor?.isPluginAvailable?.('RoarAuth');
const ssoHere = () => typeof window !== 'undefined' && (inApp() ? iosAuthOn() : (!window.roarDesktop || !!window.roarDesktop.oauth));
// the session out of the address Supabase came back to (#access_token… for the implicit flow, ?code= for PKCE)
async function takeCallback(url) {
    const u = new URL(url.replace(/^roarme:\/\//, 'https://x/'));
    const q = new URLSearchParams(u.hash.slice(1));
    u.searchParams.forEach((v, k) => { if (!q.has(k))
        q.set(k, v); });
    if (q.get('error'))
        throw new Error(q.get('error_description') || q.get('error'));
    if (q.get('code')) {
        const { error } = await supabase.auth.exchangeCodeForSession(q.get('code'));
        if (error)
            throw error;
        return;
    }
    const access_token = q.get('access_token'), refresh_token = q.get('refresh_token');
    if (!access_token || !refresh_token)
        throw new Error('Sign-in did not finish. Try again.');
    const { error } = await supabase.auth.setSession({ access_token, refresh_token });
    if (error)
        throw error;
}
// true when signed in, false when the person stopped it
async function appSso(provider) {
    if (inApp() && provider === 'apple') {
        const raw = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('');
        const r = await iosAuth('apple', { nonce: raw });
        if (!r || r.cancelled)
            return false;
        const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: r.token, nonce: raw });
        if (error)
            throw error;
        // Apple gives the name only the first time: keep it as the account's name for Onboarding
        const name = [r.given, r.family].filter(Boolean).join(' ');
        if (name)
            supabase.auth.updateUser({ data: { full_name: name } }).catch(() => { });
        return true;
    }
    const { data, error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: CALLBACK, skipBrowserRedirect: true } });
    if (error)
        throw error;
    let back = null;
    if (inApp()) {
        const r = await iosAuth('web', { url: data.url, scheme: 'roarme' });
        back = r?.url || null;
    }
    else
        back = await window.roarDesktop.oauth(data.url);
    if (!back)
        return false;
    await takeCallback(back);
    return true;
}
function useSso() {
    const [on, setOn] = useState({ apple: false, google: false });
    useEffect(() => {
        if (!ssoHere())
            return;
        let live = true;
        authProviders().then((x) => { if (live)
            setOn({ apple: !!x.apple, google: !!x.google }); });
        return () => { live = false; };
    }, []);
    return on;
}
function SsoRow({ on, before, onErr }) {
    const [busy, setBusy] = useState('');
    if (!on.apple && !on.google)
        return null;
    const go = async (provider) => {
        if (busy || (before && !before()))
            return;
        setBusy(provider);
        onErr('');
        if (inApp() || window.roarDesktop) {
            try {
                await appSso(provider);
            }
            catch (e) {
                onErr(errText(e));
            }
            setBusy('');
            return;
        }
        // back to this very page; supabase-js reads the answer from the address (detectSessionInUrl)
        const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + location.pathname } });
        if (error) {
            setBusy('');
            onErr(errText(error));
        }
    };
    return (_jsxs(_Fragment, { children: [_jsx("div", { className: "ax-or", children: "or" }), _jsxs("div", { className: "ax-sso", children: [on.apple && _jsxs("button", { type: "button", className: "ax-sso-b ax-apple", disabled: !!busy, onClick: () => go('apple'), children: [APPLE_I, busy === 'apple' ? '…' : 'Apple'] }), on.google && _jsxs("button", { type: "button", className: "ax-sso-b ax-google", disabled: !!busy, onClick: () => go('google'), children: [GOOGLE_I, busy === 'google' ? '…' : 'Google'] })] })] }));
}
export function Auth() {
    const bg = useAuthBg();
    const invitedBy = pendingInvite();
    const [mode, setMode] = useState('in'); // in | up | forgot (the password form)
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const [note, setNote] = useState('');
    // the two boxes on sign-up (Alex, 24 Nov: "with ticks, to be sure"): the Terms must be ticked, the emails may be
    const [agree, setAgree] = useState(false);
    const [news, setNews] = useState(false);
    const [nudge, setNudge] = useState(false);
    const sso = useSso();
    // the first screen is the photo with ROARME and two buttons; Sign in or Sign up slides the panel up (Alex, 26 Nov)
    const [shown, setShown] = useState(() => (invitedBy ? 'up' : null));
    const show = (m) => { setMode(m); setErr(''); setNote(''); setShown(m); };
    // the mobile number on sign-up, optional (Alex, 26 Nov); kept on the account and checked by SMS at the first entry
    const [cc, setCc] = useState(COUNTRIES[0][0]);
    const [num, setNum] = useState('');
    const swipe = useRef(null);
    // the Terms and the Privacy Policy open over the page and close back to it (Alex, 26 Nov: "it throws you somewhere you cannot come back from")
    const [legal, setLegal] = useState(null);
    // a Confirm link from the email that could not be used (emailLink.js)
    useEffect(() => {
        const on = () => { setShown('in'); setMode('in'); setErr('This link has expired or was used already. Sign in, or ask for a new email.'); };
        window.addEventListener('roarme-email-link', on);
        return () => window.removeEventListener('roarme-email-link', on);
    }, []);
    const submit = async (e) => {
        e.preventDefault();
        setErr('');
        setNote('');
        setBusy(true);
        try {
            if (mode === 'in') {
                const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
                if (error)
                    throw error;
            }
            else if (mode === 'up') {
                if (password.length < 8)
                    throw new Error('The password needs at least 8 characters.');
                const phone = num.trim() ? toE164(cc, num) : '';
                if (num.trim() && (!phone || phone.replace(/\D/g, '').length < 8))
                    throw new Error('Check the mobile number, or leave it empty.');
                if (!agree) {
                    setNudge(true);
                    setTimeout(() => setNudge(false), 700);
                    throw new Error('Please agree to the Terms of Service and the Privacy Policy to continue.');
                }
                // when the person agreed, and whether they want the emails, kept on the account itself
                const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: appUrl(), data: { terms_at: new Date().toISOString(), news, ...(phone ? { phone_pending: { cc, num: num.trim() } } : {}) } } });
                if (error)
                    throw error;
                if (!data.session)
                    setNote('Almost there: open the link we sent to your email, then sign in here.');
            }
            else {
                const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: appUrl() });
                if (error)
                    throw error;
                setNote('If there is an account with that email, a link to set a new password is on its way.');
            }
        }
        catch (x) {
            setErr(errText(x));
        }
        finally {
            setBusy(false);
        }
    };
    // email and password, as RoarMe began (Alex, 14 Nov: the sign-in by a 6-digit email code is gone again)
    return (_jsxs("div", { className: `auth ax${bg ? ' auth-own' : ''}${shown ? ' open' : ''}`, style: bg ? { '--auth-img': `url("${bg}")` } : undefined, children: [_jsxs("div", { className: "ax-intro", "aria-hidden": shown ? 'true' : undefined, children: [_jsx("div", { className: "ax-wm", children: _jsx(Wordmark, {}) }), _jsxs("div", { className: "ax-acts", children: [_jsx("button", { type: "button", className: "ax-b ax-in", tabIndex: shown ? -1 : 0, onClick: () => show('in'), children: "Sign in" }), _jsx("button", { type: "button", className: "ax-b ax-up", tabIndex: shown ? -1 : 0, onClick: () => show('up'), children: "Sign up" })] }), addingAccount() && accounts().length > 0 && _jsx("button", { type: "button", className: "ax-b ax-up ax-back", onClick: cancelAdd, children: "Back to Your Account" })] }), _jsxs("div", { className: "ax-sheet", onTouchStart: (e) => { swipe.current = { y: e.touches[0].clientY, top: e.currentTarget.scrollTop }; }, onTouchEnd: (e) => { const s0 = swipe.current; swipe.current = null; if (s0 && s0.top <= 0 && e.changedTouches[0].clientY - s0.y > 90 && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || ''))
                    setShown(null); }, children: [_jsx("button", { type: "button", className: "ax-close", "aria-label": "Back", onClick: () => setShown(null), children: _jsx("svg", { width: "22", height: "22", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", children: _jsx("path", { d: "M6 9l6 6 6-6" }) }) }), mode === 'qr' ? _jsx(QrSignIn, { onBack: () => setMode('in') }) : (_jsxs("form", { className: "auth-card", onSubmit: submit, onFocus: (e) => { const f = e.currentTarget; if (e.target.tagName === 'INPUT')
                            setTimeout(() => f.lastElementChild?.scrollIntoView({ block: 'end', behavior: 'smooth' }), 380); }, children: [_jsx(Brand, {}), invitedBy && mode !== 'forgot' && _jsxs("p", { className: "auth-invite", children: [_jsxs("b", { children: ["@", invitedBy] }), " invited you to RoarMe. ", mode === 'up' ? 'Create your account and your chat opens.' : 'Sign in and your chat opens.'] }), mode !== 'in' && _jsx("h1", { children: mode === 'up' ? 'Create your RoarAccount' : 'Forgot your password?' }), mode === 'forgot' && _jsx("p", { className: "auth-sub", children: "Type your email and we will send you a link." }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Email" }), _jsx("input", { className: "input", type: "email", autoComplete: "email", required: true, value: email, onChange: (e) => setEmail(e.target.value), placeholder: "Email" }), _jsx("i", { className: "lgx-ico", "aria-hidden": "true", children: MAIL_I })] }), mode !== 'forgot' && _jsx(PwField, { label: "Password", value: password, onChange: (e) => setPassword(e.target.value), autoComplete: mode === 'up' ? 'new-password' : 'current-password', placeholder: mode === 'up' ? 'Password, 8 or more' : 'Password' }), mode === 'up' && (_jsxs("div", { className: "ax-phone", children: [_jsx("span", { className: "ax-ptitle", children: "OPTIONAL" }), _jsxs("div", { className: "phone-field", children: [_jsxs("label", { className: "input ax-cc", children: [_jsx("span", { children: `+${cc}` }), _jsx("i", { "aria-hidden": "true", children: "\u2304" }), _jsx("select", { value: cc, onChange: (e) => setCc(e.target.value), "aria-label": "Country", children: COUNTRIES.map(([c, n]) => _jsx("option", { value: c, children: `+${c} ${n}` }, c + n)) })] }), _jsx("input", { className: "input", type: "tel", inputMode: "tel", autoComplete: "tel-national", value: num, onChange: (e) => setNum(e.target.value.replace(/[^\d\s+()-]/g, '')), placeholder: "Mobile number" })] }), _jsx("small", { className: "ax-pnote", children: "So friends can find you, confirmed by SMS." })] })), err && _jsx("p", { className: "auth-err", children: err }), note && _jsx("p", { className: "auth-note", children: note }), mode === 'up' && (_jsxs("div", { className: "auth-checks", children: [_jsxs("label", { className: `auth-check${nudge ? ' nudge' : ''}`, children: [_jsx("input", { type: "checkbox", checked: agree, onChange: (e) => { setAgree(e.target.checked); if (e.target.checked)
                                                    setErr(''); } }), _jsx("span", { className: "auth-box", "aria-hidden": "true" }), _jsxs("span", { className: "auth-check-t", children: ["I agree to the ", _jsx("a", { href: `${appUrl()}?legal=terms`, onClick: (e) => { e.preventDefault(); setLegal('terms'); }, children: "Terms" }), " and the ", _jsx("a", { href: `${appUrl()}?legal=privacy`, onClick: (e) => { e.preventDefault(); setLegal('privacy'); }, children: "Privacy Policy" }), ". No abuse tolerated."] })] }), _jsxs("label", { className: "auth-check", children: [_jsx("input", { type: "checkbox", checked: news, onChange: (e) => setNews(e.target.checked) }), _jsx("span", { className: "auth-box", "aria-hidden": "true" }), _jsx("span", { className: "auth-check-t", children: "Send me RoarMe news by email." })] })] })), _jsx("button", { className: "btn btn-main", disabled: busy, children: busy ? '…' : mode === 'in' ? 'Sign in' : mode === 'up' ? 'Sign up' : 'Send the link' }), (mode === 'in' || mode === 'up') && _jsx(SsoRow, { on: sso, onErr: setErr, before: mode === 'up' ? () => { if (agree)
                                    return true; setNudge(true); setTimeout(() => setNudge(false), 700); setErr('Please agree to the Terms of Service and the Privacy Policy to continue.'); return false; } : null }), _jsxs("div", { className: "auth-links", children: [mode === 'in' && _jsxs(_Fragment, { children: [_jsx("button", { type: "button", onClick: () => { setMode('up'); setErr(''); }, children: "Create an account" }), _jsx("button", { type: "button", onClick: () => setMode('forgot'), children: "Forgot password?" })] }), addingAccount() && accounts().length > 0 && _jsx("button", { type: "button", className: "auth-back", onClick: cancelAdd, children: "Back to Your Account" }), mode !== 'in' && _jsx("button", { type: "button", onClick: () => setMode('in'), children: "I have an account, sign in" }), mode === 'in' && !onPhone() && _jsxs("button", { type: "button", className: "qrl-go", onClick: () => { setMode('qr'); setErr(''); }, children: [QR_I, "Sign in with QR Code"] })] })] }))] }), legal && (_jsxs("div", { className: "ax-legal", role: "dialog", "aria-label": legalTitle(legal), children: [_jsxs("div", { className: "ax-legal-head", children: [_jsx("strong", { children: legalTitle(legal) }), _jsx("button", { type: "button", className: "ax-close", "aria-label": "Close", onClick: () => setLegal(null), children: _jsx("svg", { width: "20", height: "20", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", children: _jsx("path", { d: "M6 6l12 12M18 6L6 18" }) }) })] }), _jsx("div", { className: "ax-legal-body", children: _jsx(LegalDoc, { doc: legal }) })] }))] }));
}
/* After the link in the "new password" email. */
export function NewPassword({ onDone }) {
    const [password, setPassword] = useState('');
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);
    const submit = async (e) => {
        e.preventDefault();
        if (password.length < 8) {
            setErr('The password needs at least 8 characters.');
            return;
        }
        setBusy(true);
        const { error } = await supabase.auth.updateUser({ password });
        setBusy(false);
        if (error)
            setErr(errText(error));
        else
            onDone();
    };
    return (_jsx("div", { className: "auth", children: _jsxs("form", { className: "auth-card", onSubmit: submit, children: [_jsx(Brand, {}), _jsx("h1", { children: "Set a new password" }), _jsx(PwField, { label: "New password", value: password, onChange: (e) => setPassword(e.target.value), autoComplete: "new-password", placeholder: "New password, at least 8 characters" }), err && _jsx("p", { className: "auth-err", children: err }), _jsx("button", { className: "btn btn-main", disabled: busy, children: busy ? '…' : 'Save' })] }) }));
}
/* The first time (Alex, 14 Nov, after Wire's): two quiet steps, one field each, the arrow inside the field.
   First the @username people find you by (checked as you type), then the name they see. */
const GO = _jsx("svg", { viewBox: "0 0 24 24", width: "22", height: "22", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", children: _jsx("path", { d: "M5 12h14M13 6l6 6-6 6" }) });
export function Onboarding({ user, onDone }) {
    const [step, setStep] = useState('user'); // user | name | phone | code
    // a third step, optional (Alex, 15 Nov, as WhatsApp's): the mobile number, so friends find you from their contacts;
    // shown while Supabase's phone sign-in is on (Twilio Verify), checked with an SMS code, skippable
    const phoneOn = usePhoneAuth();
    const [made, setMade] = useState(null); // the profile, once written
    // the number given on sign-up waits here, ready for its SMS code (Alex, 26 Nov)
    const pending = user.user_metadata?.phone_pending;
    const [cc, setCc] = useState(() => (pending?.cc && COUNTRIES.some(([c]) => c === pending.cc) ? pending.cc : COUNTRIES[0][0]));
    const [num, setNum] = useState(() => pending?.num || '');
    const [code, setCode] = useState('');
    const [username, setUsername] = useState(() => cleanUsername((user.email || '').split('@')[0]));
    const [free, setFree] = useState(null); // null not checked · true · false (taken)
    // the name Google or Apple gave, ready in the field (it may still be changed or left empty)
    const [name, setName] = useState(() => String(user.user_metadata?.full_name || user.user_metadata?.name || '').slice(0, 64));
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);
    const okShape = USERNAME_RE.test(username);
    // is it free? asked a moment after typing stops
    useEffect(() => {
        setFree(null);
        if (!okShape)
            return undefined;
        const t = setTimeout(async () => {
            const { data } = await supabase.from('roar_people').select('id').eq('username', username).maybeSingle();
            setFree(!data);
        }, 350);
        return () => clearTimeout(t);
    }, [username, okShape]);
    const next = (e) => {
        e.preventDefault();
        setErr('');
        if (!okShape) {
            setErr('3 to 24 characters: small letters, numbers and _.');
            return;
        }
        if (free === false) {
            setErr('That username is taken. Try another.');
            return;
        }
        setStep('name');
    };
    const finish = async (e) => {
        e.preventDefault();
        setErr('');
        setBusy(true);
        const { error } = await supabase.from('roar_profiles').insert({ id: user.id, username, display_name: name.trim() });
        const { data } = error ? {} : await supabase.from('roar_people').select('*').eq('id', user.id).single();
        setBusy(false);
        if (error) {
            setErr(/duplicate|unique/i.test(error.message || '') ? 'That username was just taken. Pick another.' : errText(error));
            if (/duplicate|unique/i.test(error.message || ''))
                setStep('user');
        }
        else if (phoneOn) {
            setMade(data);
            setStep('phone');
        }
        else
            onDone(data);
    };
    const sendCode = async (e) => {
        e.preventDefault();
        const phone = toE164(cc, num);
        if (!phone) {
            setErr('Check the number.');
            return;
        }
        setErr('');
        setBusy(true);
        const { error } = await supabase.auth.updateUser({ phone });
        setBusy(false);
        if (error)
            setErr(smsErr(error));
        else
            setStep('code');
    };
    const checkCode = async (e) => {
        e.preventDefault();
        setErr('');
        setBusy(true);
        const { error } = await supabase.auth.verifyOtp({ phone: toE164(cc, num), token: code.trim(), type: 'phone_change' });
        setBusy(false);
        if (error)
            setErr('That code is not right. Check the SMS and try again.');
        else
            onDone(made);
    };
    return (_jsx("div", { className: "auth ob", children: step === 'user' ? (_jsxs("form", { className: "ob-step", onSubmit: next, children: [_jsx("h1", { children: "Your username" }), _jsx("p", { className: "ob-sub", children: "Pick your username. It helps others find you on RoarMe and start a chat with you." }), _jsxs("div", { className: `ob-field${free === false ? ' bad' : ''}`, children: [_jsx("i", { children: "@" }), _jsx("input", { value: username, onChange: (e) => setUsername(cleanUsername(e.target.value)), placeholder: "username", autoFocus: true, autoCapitalize: "none", autoCorrect: "off", spellCheck: "false", "aria-label": "Username" }), _jsx("button", { type: "submit", className: `ob-go${okShape && free !== false ? ' on' : ''}`, "aria-label": "Continue", children: GO })] }), _jsx("p", { className: `ob-hint${free === false || err ? ' bad' : free ? ' good' : ''}`, children: err || (free === false ? 'That username is taken. Try another.' : free && okShape ? 'Free ✓' : '3 to 24 characters. a to z, 0 to 9 and _ only.') }), _jsx("div", { className: "ob-links", children: _jsx("button", { type: "button", className: "btn btn-sm", onClick: () => supabase.auth.signOut(), children: "Sign out" }) })] })) : step === 'phone' ? (_jsxs("form", { className: "ob-step", onSubmit: sendCode, children: [_jsx("h1", { children: "Your phone number" }), _jsx("p", { className: "ob-sub", children: "Add your number and you will find more of your friends on RoarMe, and they will find you. It stays private: only people who already have your number can find you by it." }), _jsxs("div", { className: "ob-field ob-phone", children: [_jsx(PhoneField, { cc: cc, setCc: setCc, num: num, setNum: setNum, autoFocus: true }), _jsx("button", { type: "submit", className: `ob-go${num.replace(/\D/g, '').length >= 6 ? ' on' : ''}`, disabled: busy, "aria-label": "Send code", children: busy ? '…' : GO })] }), _jsx("p", { className: `ob-hint${err ? ' bad' : ''}`, children: err || 'We send a 6-digit code by SMS.' }), _jsx("div", { className: "ob-links", children: _jsx("button", { type: "button", className: "btn btn-sm", onClick: () => onDone(made), children: "Not now" }) })] })) : step === 'code' ? (_jsxs("form", { className: "ob-step", onSubmit: checkCode, children: [_jsx("h1", { children: "The code" }), _jsxs("p", { className: "ob-sub", children: ["Type the 6 digits we sent by SMS to ", _jsx("b", { children: toE164(cc, num) }), "."] }), _jsxs("div", { className: "ob-field", children: [_jsx("input", { value: code, onChange: (e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6)), inputMode: "numeric", autoComplete: "one-time-code", placeholder: "123456", autoFocus: true, "aria-label": "Code" }), _jsx("button", { type: "submit", className: `ob-go${code.length === 6 ? ' on' : ''}`, disabled: busy || code.length < 6, "aria-label": "Continue", children: busy ? '…' : GO })] }), _jsx("p", { className: `ob-hint${err ? ' bad' : ''}`, children: err || ' ' }), _jsxs("div", { className: "ob-links", children: [_jsx("button", { type: "button", className: "btn btn-sm", onClick: () => { setErr(''); setCode(''); setStep('phone'); }, children: "Change Number" }), _jsx("button", { type: "button", className: "btn btn-sm", onClick: () => onDone(made), children: "Not now" })] })] })) : (_jsxs("form", { className: "ob-step", onSubmit: finish, children: [_jsx("h1", { children: "Your name" }), _jsxs("p", { className: "ob-sub", children: ["Shown on your messages, next to ", _jsxs("b", { children: ["@", username] }), ". You can change it later."] }), _jsxs("div", { className: "ob-field", children: [_jsx("input", { value: name, onChange: (e) => setName(e.target.value), placeholder: "Your name", autoFocus: true, "aria-label": "Your name" }), _jsx("button", { type: "submit", className: "ob-go on", disabled: busy, "aria-label": "Continue", children: busy ? '…' : GO })] }), _jsx("p", { className: `ob-hint${err ? ' bad' : ''}`, children: err || 'You can leave it empty and your @username shows instead.' }), _jsx("div", { className: "ob-links", children: _jsx("button", { type: "button", className: "btn btn-sm", onClick: () => { setErr(''); setStep('user'); }, children: "Back" }) })] })) }));
}
/* the second step: the 6-digit code from the authenticator app (Settings > Privacy and Security) */
export function MfaGate({ onDone }) {
    const [code, setCode] = useState('');
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);
    const submit = async (e) => {
        e.preventDefault();
        setErr('');
        setBusy(true);
        const { data } = await supabase.auth.mfa.listFactors();
        const f = (data?.totp || []).find((x) => x.status === 'verified');
        const { error } = f ? await supabase.auth.mfa.challengeAndVerify({ factorId: f.id, code: code.trim() }) : { error: { message: 'No authenticator found for this account.' } };
        setBusy(false);
        if (error) {
            setErr(errText(error));
            setCode('');
        }
        else
            onDone();
    };
    return (_jsx("div", { className: "auth", children: _jsxs("form", { className: "auth-card", onSubmit: submit, children: [_jsx(Brand, {}), _jsx("h1", { children: "Two-step verification" }), _jsx("p", { className: "auth-sub", children: "Type the 6-digit code from your authenticator app." }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Code" }), _jsx("input", { className: "input mfa-code", inputMode: "numeric", autoComplete: "one-time-code", autoFocus: true, value: code, onChange: (e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6)), placeholder: "123456" })] }), err && _jsx("p", { className: "auth-err", children: err }), _jsx("button", { type: "submit", className: "btn btn-main", disabled: busy || code.length !== 6, children: busy ? '…' : 'Continue' }), _jsx("div", { className: "auth-links", children: _jsx("button", { type: "button", onClick: () => supabase.auth.signOut(), children: "Sign out" }) })] }) }));
}
