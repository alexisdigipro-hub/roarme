import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { Fragment } from 'react';
// THEMADLIONS however it is written (The Mad Lions, Themadlions, themadlions…) shows as the logo: THE MAD LIONS in
// capitals, MAD bold; in a message it is a link to themadlions.com (Alex, 5 Dec). rest() renders the text around it.
const TML_RX = /(the\s*mad\s*lions)/giu;
export function tmlWord(text, link, rest = (t) => t) {
    if (typeof text !== 'string' || !/mad\s*lions/i.test(text))
        return rest(text);
    return text.split(TML_RX).map((t, i) => {
        if (!(i % 2))
            return t ? _jsx(Fragment, { children: rest(t) }, i) : null;
        const w = _jsxs(_Fragment, { children: ["THE", _jsx("b", { children: "MAD" }), "LIONS"] });
        return link ? _jsx("a", { className: "tml-word", href: "https://themadlions.com", target: "_blank", rel: "noreferrer noopener", onClick: (e) => e.stopPropagation(), children: w }, i) : _jsx("span", { className: "tml-word", children: w }, i);
    });
}
