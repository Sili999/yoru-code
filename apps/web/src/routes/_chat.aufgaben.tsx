import { createFileRoute } from "@tanstack/react-router";

import { AufgabenPage } from "../yoru/AufgabenPage";

export const Route = createFileRoute("/_chat/aufgaben")({
  component: AufgabenPage,
});
