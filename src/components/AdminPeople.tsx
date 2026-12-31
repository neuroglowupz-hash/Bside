"use client";

import { useState } from "react";
import type { People, Tally, Visit } from "@/lib/admin";

const when = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso)) : "never";

function country(code: string) {
  if (!code) return "Unknown country";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

function Bars({ title, rows, label }: { title: string; rows: Tally[]; label: (name: string) => string }) {
  const most = Math.max(1, ...rows.map((r) => r.n));
  return (
    <section className="panel">
      <h2>{title}</h2>
      {rows.length ? (
        <ul className="admin-bars">
          {rows.map((r) => (
            <li key={r.name}>
              <span>{label(r.name)}</span>
              <b>{r.n}</b>
              <i style={{ width: `${(r.n / most) * 100}%` }} aria-hidden="true" />
            </li>
          ))}
        </ul>
      ) : <p className="hint">No visits noted yet.</p>}
    </section>
  );
}

/** Numbers, people and visits. The database only answers this for an admin account. */
export function AdminPeople({ tab, data }: { tab: "overview" | "people" | "visits"; data: People }) {
  const [find, setFind] = useState("");
  const [page, setPage] = useState("");
  const { totals } = data;
  const wanted = find.trim().toLowerCase();

  if (tab === "overview") {
    return (
      <>
        <div className="admin-totals">
          <div><strong>{totals.pages}</strong>pages</div>
          <div><strong>{totals.accounts}</strong>accounts with an email</div>
          <div><strong>{totals.visits}</strong>visitors on all counters</div>
          <div><strong>{totals.day}</strong>visits noted in 24 hours</div>
          <div><strong>{totals.week}</strong>visits noted in 7 days</div>
          <div><strong>{totals.taps}</strong>link taps</div>
        </div>
        <Bars title="Phones and computers" rows={data.devices} label={(n) => n || "Unknown"} />
        <Bars title="Browsers and apps" rows={data.browsers} label={(n) => n || "Unknown"} />
        <Bars title="Countries" rows={data.countries} label={country} />
        <Bars title="Came from" rows={data.referrers} label={(n) => n || "Typed or shared directly"} />
      </>
    );
  }

  if (tab === "people") {
    const shown = data.people.filter((p) => !wanted || `${p.username ?? ""} ${p.name} ${p.email}`.toLowerCase().includes(wanted));
    return (
      <>
        <label className="field">Find a person
          <input type="search" value={find} placeholder="Name, page or email" onChange={(e) => setFind(e.target.value)} />
        </label>
        <p className="hint">{shown.length} {shown.length === 1 ? "person" : "people"}</p>
        <ul className="admin-list">
          {shown.map((p) => (
            <li key={p.id}>
              {p.username ? <a href={`/${p.username}`} target="_blank" rel="noopener noreferrer"><strong>/{p.username}</strong> {p.name}</a> : <strong>No page yet</strong>}
              <span>{p.email || "No email (not signed up)"}{p.suspended ? ", suspended" : ""}{p.verified ? ", verified" : ""}</span>
              <span>Joined {when(p.joined)}. Last log-in {when(p.seen)}. Last used {when(p.active)}.</span>
              {p.username && <span>{p.visits} visitors, {p.taps} link taps, {p.planes} planes, {p.links} links, {p.photos} photos, {p.notes} notes</span>}
              {p.username && data.visits.some((v) => v.username === p.username) && (
                <Visitors rows={data.visits.filter((v) => v.username === p.username)} />
              )}
            </li>
          ))}
        </ul>
      </>
    );
  }

  const pages = [...new Set(data.visits.map((v) => v.username))].sort();
  const rows = data.visits.filter((v) => !page || v.username === page);
  return (
    <>
      <label className="field">Page
        <select value={page} onChange={(e) => setPage(e.target.value)}>
          <option value="">All pages</option>
          {pages.map((u) => <option key={u} value={u}>/{u}</option>)}
        </select>
      </label>
      <p className="hint">The latest {rows.length} {rows.length === 1 ? "visit" : "visits"}. One per device per page each day, and your own visits are left out.</p>
      <ul className="admin-list">
        {rows.map((v, i) => <Row key={`${v.at}-${i}`} visit={v} name />)}
      </ul>
    </>
  );
}

function Row({ visit, name }: { visit: Visit; name?: boolean }) {
  return (
    <li>
      <strong>{name ? `/${visit.username}, ` : ""}{visit.device || "Unknown device"}</strong>
      <span>{visit.browser}, {country(visit.country)}{visit.referrer ? `, from ${visit.referrer}` : ""}</span>
      <span>{when(visit.at)}</span>
    </li>
  );
}

/** One person's latest visitors, folded away until asked for. */
function Visitors({ rows }: { rows: Visit[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide visitors" : "See their visitors"}</button>
      {open && <ul className="admin-list">{rows.slice(0, 30).map((v, i) => <Row key={`${v.at}-${i}`} visit={v} />)}</ul>}
    </>
  );
}
