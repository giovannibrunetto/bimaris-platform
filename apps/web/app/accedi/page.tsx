import { redirect } from "next/navigation";
import AccessGateway from "./AccessGateway";
import { getOperatorDestination } from "./operator-destination";

export default async function AccessPage({ searchParams }: {
  searchParams: Promise<{ next?: string; errore?: string }>;
}) {
  const params = await searchParams;
  const destination = getOperatorDestination(params.next);
  if (destination) redirect(`/accedi/operatore?next=${encodeURIComponent(destination)}`);
  const error = params.errore === "operatore" || params.errore === "accesso" ? params.errore : undefined;
  return <AccessGateway error={error} />;
}
