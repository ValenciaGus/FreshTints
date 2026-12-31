import Dashboard from "./dashboard";

export default async function Staff({searchParams}:{searchParams:Promise<{signin?:string|string[]}>}) {
  const {signin}=await searchParams;
  return <Dashboard signin={String(signin??"")} />;
}
