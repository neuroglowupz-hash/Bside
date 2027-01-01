"use client";

import { whatsapp } from "@/lib/site";

/** Ready-made messages, so asking friends over takes one tap. */
export function Invites({ link, quiz, onCopy }: { link: string; quiz: boolean; onCopy: (text: string) => void }) {
  const messages = [
    { name: "Sign my wall", text: `Leave me a note on my page: ${link}` },
    ...(quiz ? [{ name: "Take my quiz", text: `How well do you know me? Take my quiz: ${link}/quiz` }] : []),
    { name: "Fill my slam book", text: `Fill a page in my slam book: ${link}` },
  ];
  return (
    <ul className="invites">
      {messages.map((m) => (
        <li key={m.name}>
          <span><strong>{m.name}</strong>{m.text}</span>
          <span className="invite-actions">
            <button type="button" className="paper-button" aria-label={`Copy "${m.name}"`} onClick={() => onCopy(m.text)}>Copy</button>
            <a className="paper-button" href={whatsapp(m.text)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          </span>
        </li>
      ))}
    </ul>
  );
}
