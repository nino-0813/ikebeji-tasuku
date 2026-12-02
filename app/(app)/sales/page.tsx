import { TeamLedgerPage } from "@/components/TeamLedgerPage";

export default async function Page({ searchParams }: PageProps<"/sales">) {
  const { month, project } = await searchParams;
  return <TeamLedgerPage sale={true} month={typeof month === "string" ? month : undefined}
    project={typeof project === "string" ? project : undefined}/>;
}
