import { Landing } from "@/components/Landing";

export default function Home() {
  const first = ["sea", "picnic", "street", "avatar", "cover"];
  return (
    <>
      {first.map((name) => <link key={name} rel="preload" as="image" href={`/sample/${name}.webp`} />)}
      <Landing />
    </>
  );
}
