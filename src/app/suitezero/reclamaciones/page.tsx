import { ClaimsInbox } from "./Inbox"

export default async function AllClaimsPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { ok } = await searchParams
  return <ClaimsInbox view="todas" ok={ok} />
}
