const P = {
  play: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>', back: '<path d="M15 5l-7 7 7 7"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 5-6 8-6s7 1 8 6"/>',
  gun: '<path d="M3 8h18v4h-8l-2 3H9l1-3H8l-2 6H3l2-6H3z"/>', up: '<path d="M12 20V6M6 11l6-6 6 6M5 21h14"/>', star: '<path d="M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.8 6.4 20l1.3-6.2L3 9.5l6.3-.7z"/>',
  gift: '<path d="M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7c-6 0-5-6-2-4l2 4 2-4c3-2 4 4-2 4"/>', gear: '<circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  lock: '<path d="M6 11h12v9H6zM8 11V8a4 4 0 018 0v3"/>', coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 5-4 5-4-5z" fill="currentColor"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4zM16 9c2 2 2 4 0 6M18.500 6c4 3 4 9 0 12"/>', mute: '<path d="M4 9h4l5-4v14l-5-4H4zM16 9l6 6M22 9l-6 6"/>',
};
export const icon = n => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${P[n]}</svg>`;
