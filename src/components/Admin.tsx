"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AccountForm } from "./AccountForm";
import { AdminPeople } from "./AdminPeople";
import { PixelIcon } from "./PixelIcon";
import { adminAct, adminOverview, adminPeople, adminSignOut, signedInAs, type AdminAction, type Overview, type People } from "@/lib/admin";
import { ready } from "@/lib/device";
import { isLive } from "@/lib/supabase";
import { cleanUsername } from "@/lib/username";

function Block({ title, empty, children }: { title: string; empty: boolean; children: ReactNode }) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {empty ? <p className="hint">Nothing here.</p> : children}
    </section>
  );
}

type Tab = "overview" | "people" | "visits" | "reports";
const TABS: [Tab, string][] = [["overview", "Overview"], ["people", "People"], ["visits", "Visitors"], ["reports", "Reports"]];

export function Admin() {
  const [data, setData] = useState<Overview | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [sure, setSure] = useState("");
  const [message, setMessage] = useState("");

  const [people, setPeople] = useState<People | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [account, setAccount] = useState("");

  const load = () =>
    ready()
      .then(async () => {
        const [overview, everyone, email] = await Promise.all([adminOverview(), adminPeople(), signedInAs()]);
        setPeople(everyone);
        setAccount(email);
        setData(overview);
      })
      .catch(() => setData(null));
  useEffect(() => {
    load();
  }, []);

  async function act(action: AdminAction, target: string, done: string) {
    try {
      await adminAct(action, target);
      setMessage(done);
      await load();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "That did not go through.");
    }
    setSure("");
  }

  /** Actions that hurt someone's page ask for a second tap. */
  const careful = (action: AdminAction, target: string, label: string, done: string) => {
    const key = `${action}:${target}`;
    return (
      <button type="button" onClick={() => (sure === key ? act(action, target, done) : setSure(key))}>
        {sure === key ? `Tap again to ${label.toLowerCase()}` : label}
      </button>
    );
  };

  if (data === undefined || data === null) {
    return (
      <main className="account-screen">
        <div className="account-art">
          <a className="brand" href="/"><PixelIcon name="logo" />bside</a>
          <p>This page is for the site admin.</p>
        </div>
        <div className="account-card">
          {data === undefined ? (
            <p className="loading" role="status">Checking</p>
          ) : account ? (
            <div className="account">
              <p className="hint">You are logged in as {account}, which is not an admin account.</p>
              <button type="button" className="paper-button" onClick={() => adminSignOut().then(() => { setAccount(""); load(); })}>Log out</button>
            </div>
          ) : (
            <AccountForm mode="login" demo={!isLive} onDone={load} />
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="studio admin">
      <div className="editor">
        <h1>Admin</h1>
        {!isLive && <p className="hint">Demo: on the live site only you can open this.</p>}
        <div className="admin-tabs" role="group" aria-label="Part of the admin page">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>
          ))}
          <button type="button" onClick={() => load()}>Refresh</button>
        </div>
        <p className="form-note" role="status">{message}</p>

        {tab !== "reports" && (people ? <AdminPeople tab={tab} data={people} /> : <p className="hint">The list did not load. Try Refresh.</p>)}

        {tab === "reports" && (
        <>

        <Block title="Badge requests" empty={!data.requests.length}>
          <ul className="moderate">
            {data.requests.map((r) => (
              <li key={r.username}>
                <span><strong>/{r.username}</strong> says they are <a href={`https://instagram.com/${r.instagram}`} target="_blank" rel="noopener noreferrer">@{r.instagram}</a>. Open the profile and look for mybside.in/{r.username} in the bio.</span>
                <span className="moderate-actions">
                  <button type="button" onClick={() => act("approve", r.username, "Badge given.")}>Link is there, approve</button>
                  <button type="button" onClick={() => act("reject", r.username, "Request turned down.")}>Reject</button>
                </span>
              </li>
            ))}
          </ul>
        </Block>

        <Block title="Reported posts" empty={!data.posts.length}>
          <ul className="moderate">
            {data.posts.map((p) => (
              <li key={p.id}>
                <span><strong>/{p.username}</strong>, from {p.author}: {p.text}</span>
                <span className="reported">Reported {p.reports}×</span>
                <span className="moderate-actions">
                  {careful(p.kind === "note" ? "remove_note" : "remove_photo", p.id, "Remove", "Removed.")}
                  <button type="button" onClick={() => act(p.kind === "note" ? "keep_note" : "keep_photo", p.id, "Kept.")}>Keep</button>
                </span>
              </li>
            ))}
          </ul>
        </Block>

        <Block title="Reported pages" empty={!data.flagged.length}>
          <ul className="moderate">
            {data.flagged.map((f) => (
              <li key={f.username}>
                <span><a href={`/${f.username}`}>/{f.username}</a> {f.reason}</span>
                <span className="reported">Reported {f.reports}×</span>
                <span className="moderate-actions">
                  {careful("suspend", f.username, "Suspend", "Page suspended.")}
                  <button type="button" onClick={() => act("dismiss", f.username, "Report cleared.")}>Dismiss</button>
                </span>
              </li>
            ))}
          </ul>
        </Block>

        <section className="panel">
          <h2>A page or a name</h2>
          <label className="field">Username
            <input value={name} autoCapitalize="none" spellCheck={false} aria-label="Page or name to act on" onChange={(e) => { setName(cleanUsername(e.target.value)); setSure(""); }} />
          </label>
          {name.length >= 3 && (
            <span className="moderate-actions wrap">
              <button type="button" onClick={() => act("reserve", name, `${name} is reserved.`)}>Reserve name</button>
              {careful("suspend", name, "Suspend", "Page suspended.")}
              <button type="button" onClick={() => act("unsuspend", name, "Page is back.")}>Unsuspend</button>
              {careful("unverify", name, "Remove badge", "Badge removed.")}
              {careful("take_name", name, "Take name back", "Name taken back and reserved.")}
            </span>
          )}
        </section>

        <Block title="Reserved names" empty={!data.reserved.length}>
          <ul className="moderate">
            {data.reserved.map((r) => (
              <li key={r}><span>{r}</span><span className="moderate-actions"><button type="button" onClick={() => act("unreserve", r, `${r} can be claimed again.`)}>Free it</button></span></li>
            ))}
          </ul>
        </Block>

        <Block title="Suspended" empty={!data.suspended.length}>
          <ul className="moderate">
            {data.suspended.map((u) => (
              <li key={u}><span>/{u}</span><span className="moderate-actions"><button type="button" onClick={() => act("unsuspend", u, "Page is back.")}>Unsuspend</button></span></li>
            ))}
          </ul>
        </Block>

        <Block title="Verified" empty={!data.verified.length}>
          <ul className="moderate">
            {data.verified.map((u) => (
              <li key={u}><span>/{u}</span><span className="moderate-actions">{careful("unverify", u, "Remove badge", "Badge removed.")}</span></li>
            ))}
          </ul>
        </Block>
        </>
        )}
      </div>
    </main>
  );
}
