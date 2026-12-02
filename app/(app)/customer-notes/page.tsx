import { TeamLedgerPage } from "@/components/TeamLedgerPage";

export default async function Page({ searchParams }: PageProps<"/customer-notes">) {
  const { month, project } = await searchParams;
  return <TeamLedgerPage sale={false} month={typeof month === "string" ? month : undefined}
    project={typeof project === "string" ? project : undefined}/>;
}
