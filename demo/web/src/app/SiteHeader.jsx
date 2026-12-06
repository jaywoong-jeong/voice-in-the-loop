const links = [
  ["/", "소개", "home"],
  ["/cases", "공청회 재현", "cases"],
  ["/rehearsal", "새 공청회", "rehearsal"],
  ["/experiments", "실험", "experiments"],
];

export default function SiteHeader({ active }) {
  return <header className="demo-header">
    <a href="/">Voice in the Loop</a>
    <nav aria-label="주요 메뉴">
      {links.map(([href, label, key]) => <a key={key} href={href} aria-current={active === key ? "page" : undefined}>{label}</a>)}
    </nav>
  </header>;
}
