// Position text in the playfield's local coordinates so orientation changes
// and board scaling do not separate the bubble from its speaker.
export function placeSpeechBubble(bubble, bounds, anchorX, anchorY, widthFraction = .45) {
  const inset = 5;
  const leftEdge = bounds.left + inset;
  const rightEdge = bounds.left + bounds.width - inset;
  bubble.style.maxWidth = `${Math.max(1, Math.min(152, (rightEdge - leftEdge) * widthFraction))}px`;
  const width = bubble.offsetWidth;
  const left = Math.max(leftEdge, Math.min(rightEdge - width, anchorX - width / 2));
  const above = anchorY - bubble.offsetHeight - 9;
  bubble.style.left = `${left}px`;
  bubble.style.top = `${Math.max(bounds.top + inset, above)}px`;
  bubble.style.setProperty('--speech-tail', `${Math.max(7, Math.min(width - 7, anchorX - left))}px`);
}
