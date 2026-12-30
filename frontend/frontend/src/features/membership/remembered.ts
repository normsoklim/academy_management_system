// A note in this browser that its last visitor was an active member, so pages can open with the
// member look before the API has answered. It only picks a look: it holds no name, ID or token, and
// the API still decides who is a member and what they pay.
const KEY = "aa_member";
const ATTRIBUTE = "data-member";

/** Runs in <body> before the first paint. */
export const REMEMBERED_SCRIPT = `try{if(localStorage.getItem("${KEY}"))document.documentElement.setAttribute("${ATTRIBUTE}","")}catch{}`;

export const looksLikeMember = () => document.documentElement.hasAttribute(ATTRIBUTE);

/** Back to the public look on this page; the next page load may still start as a member. */
export const dropMemberLook = () => document.documentElement.removeAttribute(ATTRIBUTE);

export function rememberMember(member: boolean) {
  document.documentElement.toggleAttribute(ATTRIBUTE, member);
  try {
    if (member) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // Storage is blocked: pages open with the public look first.
  }
}
