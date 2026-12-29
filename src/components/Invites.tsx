"use client";

import { whatsapp } from "@/lib/site";

/** Ready-made messages, so asking friends over takes one tap. */
export function Invites({ link, quiz, onCopy }: { link: string; quiz: boolean; onCopy: (text: string) => void }) {
  const messages = [
    { name: "Sign my wall", text: `Sign my wall before I see who forgot me: ${link}` },
    ...(quiz ? [{ name: "Take my quiz", text: `How well do you really know me? Take my quiz: ${link}` }] : []),
    { name: "Fill my slam book", text: `Remember slam books? Fill a page in mine: ${link}` },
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
