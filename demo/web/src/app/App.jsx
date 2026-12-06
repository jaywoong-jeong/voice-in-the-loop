import { lazy, Suspense } from "react";
import SiteHeader from "./SiteHeader.jsx";
import Landing from "../landing/Landing.jsx";
import "./public-demo.css";

const HearingLab = lazy(() => import("../lab/hearings/HearingLab.jsx"));

const Validation = lazy(() => import("../lab/hearings/components/Validation.jsx"));
const Rehearsal = lazy(() => import("../rehearsal/Rehearsal.jsx"));
const Experiments = lazy(() => import("../experiments/Experiments.jsx"));

function route(path) {
  if (path === "/") return { area: "home", view: <Landing /> };
  const validation = path.match(/^\/(?:cases|lab)\/([a-z0-9-]+)\/validation$/);
  if (validation) return { area: "cases", view: <Validation caseId={validation[1]} /> };
  if (/^\/(?:cases|lab)(?:\/|$)/.test(path)) return { area: "cases", view: <HearingLab /> };
  if (path === "/rehearsal") return { area: "rehearsal", view: <Rehearsal /> };
  if (path === "/experiments") return { area: "experiments", view: <Experiments /> };
  return {
    area: "",
    view: (
      <main className="mx-auto max-w-xl p-12">
        <h1 className="text-xl font-semibold">페이지를 찾을 수 없습니다.</h1>
        <a className="mt-5 inline-block text-sm underline" href="/">처음으로</a>
      </main>
    ),
  };
}

export default function App() {
  const { area, view } = route(location.pathname.replace(/\/$/, "") || "/");
  return (
    <>
      <SiteHeader active={area} />
      <Suspense fallback={<p role="status" className="p-12 text-center text-sm text-muted-foreground">화면을 불러오고 있습니다.</p>}>
        {view}
      </Suspense>
    </>
  );
}
