/**
 * Is the app shown inside another page (S8)? The policy is a meta tag, so it cannot set `frame-ancestors`; a framed
 * app could be clicked through by the page around it.
 */
export const isFramed = (win: { top: unknown; self: unknown }): boolean => win.top !== win.self;
