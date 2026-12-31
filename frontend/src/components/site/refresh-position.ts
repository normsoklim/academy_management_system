/**
 * Inline, at the end of the page: after a refresh, some browsers paint the top of the page before
 * they go back to the old position. This goes there before the first paint, so the glide in
 * ScrollToTop.tsx starts without a jump.
 */
export const REFRESH_POSITION_SCRIPT = `(function(){try{
var k="aa_scroll",s=JSON.parse(sessionStorage.getItem(k)||"null"),n=performance.getEntriesByType("navigation")[0];
addEventListener("pagehide",function(){try{sessionStorage.setItem(k,JSON.stringify([location.pathname,scrollY]))}catch(e){}});
if(s&&n&&n.type==="reload"&&!location.hash&&s[0]===location.pathname)scrollTo(0,s[1]);
}catch(e){}})()`;
