// oxlint-disable t3code/no-untranslated-copy -- Yoru Code's own menu is German only
import { useNavigate } from "@tanstack/react-router";
import * as Schema from "effect/Schema";
import { ListTodoIcon, MicIcon, MicOffIcon, PaletteIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import {
  Menu,
  MenuCheckboxItem,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "~/components/ui/menu";
import { SidebarMenuButton, SidebarMenuItem, useSidebarMobile } from "~/components/ui/sidebar";
import { toastManager } from "~/components/ui/toast";
import { useLocalStorage } from "~/hooks/useLocalStorage";
import { useTheme } from "~/hooks/useTheme";
import { usePrimaryEnvironmentId } from "~/state/environments";
import { getThemeDefinition, installCustomTheme } from "~/themePalette";

import { useAufgabenStore } from "./aufgabenStore";
import { BRAIN_DUMP_KEY } from "./BrainDump";
import { rufeHelfer } from "./helfer";
import { NEON_THEME } from "./neonTheme";
import { gueltigesThema, PUSH_KEY, sende } from "./push";

const DESIGNS = [
  { id: "yoru", name: "Yoru", theme: "yoru", modus: "dark" },
  { id: "hiru", name: "Hiru", theme: "yoru", modus: "light" },
  { id: "neon", name: "Neon", theme: NEON_THEME.id, modus: "dark" },
  { id: "terminal", name: "Terminal (T3 Standard)", theme: "dark", modus: "dark" },
] as const;
const BEWEGUNGEN = [
  { id: "voll", name: "Voll" },
  { id: "ruhig", name: "Ruhig" },
  { id: "aus", name: "Aus" },
] as const;

async function schalteRainmeter(design: string, bewegung: string) {
  // Terminal has no Rainmeter theme; the cards keep the last one.
  if (design === "terminal") return;
  try {
    await rufeHelfer("design", { design, bewegung });
  } catch (fehler) {
    toastManager.add({
      type: "warning",
      title: "Rainmeter nicht umgeschaltet",
      description: fehler instanceof Error ? fehler.message : String(fehler),
    });
  }
}

// Switches the OpenUse Voice widget on the primary machine on and off.
function StimmeKnopf({ verbunden }: { readonly verbunden: boolean }) {
  // null while unknown or switching.
  const [an, setAn] = useState<boolean | null>(null);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- the widget's state is read once the machine is connected
  useEffect(() => {
    if (!verbunden) return;
    rufeHelfer("stimme", {}).then(setAn, () => setAn(false));
  }, [verbunden]);

  const schalte = async () => {
    const vorher = an;
    setAn(null);
    try {
      setAn(await rufeHelfer("stimme", { an: !vorher }));
    } catch (fehler) {
      setAn(vorher);
      toastManager.add({
        type: "error",
        title: "OpenUse Voice nicht umgeschaltet",
        description: fehler instanceof Error ? fehler.message : String(fehler),
      });
    }
  };

  const titel =
    an === null
      ? "OpenUse Voice …"
      : an
        ? "OpenUse Voice ausschalten"
        : "OpenUse Voice einschalten";
  return (
    <SidebarMenuItem className="shrink-0">
      <SidebarMenuButton
        aria-label={titel}
        aria-pressed={an === true}
        disabled={an === null}
        onClick={() => void schalte()}
        size="icon"
        title={titel}
      >
        {an ? <MicIcon /> : <MicOffIcon className="opacity-50" />}
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

// The ntfy topic for pushes to the phone. An empty field switches them off.
function PushDialog({ onClose }: { readonly onClose: () => void }) {
  const [gespeichert, setGespeichert] = useLocalStorage(PUSH_KEY, "", Schema.String);
  const [thema, setThema] = useState(gespeichert);
  const neu = thema.trim();
  const gueltig = gueltigesThema(neu);

  const teste = () =>
    sende(neu, "Yoru Code", "Testmeldung", true).then(
      () => toastManager.add({ type: "success", title: "Testmeldung gesendet" }),
      (fehler: unknown) =>
        toastManager.add({
          type: "error",
          title: "Testmeldung nicht gesendet",
          description: fehler instanceof Error ? fehler.message : String(fehler),
        }),
    );

  return (
    <Dialog open onOpenChange={(offen) => (offen ? undefined : onClose())}>
      <DialogPopup>
        <DialogHeader>
          <DialogTitle>Push aufs Handy</DialogTitle>
          <DialogDescription>
            Thema aus der ntfy-App, 20 bis 64 Zeichen. Leer schaltet Push aus.
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <Input
            aria-invalid={neu !== "" && !gueltig}
            aria-label="ntfy-Thema"
            onChange={(ereignis) => setThema(ereignis.target.value)}
            type="password"
            value={thema}
          />
        </DialogPanel>
        <DialogFooter>
          <Button disabled={!gueltig} onClick={() => void teste()} variant="outline">
            Testen
          </Button>
          <Button
            disabled={neu !== "" && !gueltig}
            onClick={() => {
              setGespeichert(neu);
              onClose();
            }}
          >
            Speichern
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

export function ZentraleMenu() {
  const [pushOffen, setPushOffen] = useState(false);
  const navigate = useNavigate();
  const { isMobile, setOpenMobile } = useSidebarMobile();
  const { theme, themeHalves, resolvedTheme, setTheme, setAppearanceMode } = useTheme();
  const themeId = themeHalves?.[resolvedTheme] ?? theme;
  // Empty until chosen here, so a design change keeps the motion Rainmeter already has.
  const [bewegung, setBewegung] = useLocalStorage("yoru:bewegung", "", Schema.String);
  // Off at first: the cards may use a design T3 Code does not have, such as Glas.
  const [rainmeter, setRainmeter] = useLocalStorage("yoru:rainmeter", false, Schema.Boolean);
  const [formen, setFormen] = useLocalStorage(BRAIN_DUMP_KEY, true, Schema.Boolean);
  const verbunden = usePrimaryEnvironmentId() !== null;
  const jetzt = useAufgabenStore(
    (state) => state.stand?.aufgaben.filter((aufgabe) => aufgabe.stufe === "jetzt").length ?? 0,
  );
  const lade = useAufgabenStore((state) => state.lade);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- the badge needs one read once the machine is connected
  useEffect(() => {
    if (verbunden) void lade();
  }, [verbunden, lade]);

  const aktiv = DESIGNS.find(
    (design) => design.theme === themeId && design.modus === resolvedTheme,
  );

  const waehleDesign = (id: string) => {
    const design = DESIGNS.find((eintrag) => eintrag.id === id);
    if (!design) return;
    try {
      if (design.id === "neon" && getThemeDefinition(NEON_THEME.id) === null) {
        installCustomTheme(NEON_THEME);
      }
    } catch (fehler) {
      toastManager.add({
        type: "error",
        title: "Neon ließ sich nicht anlegen",
        description: fehler instanceof Error ? fehler.message : String(fehler),
      });
      return;
    }
    if (setTheme(design.theme) && setAppearanceMode(design.modus)) {
      if (rainmeter) void schalteRainmeter(design.id, bewegung);
    }
  };

  return (
    <>
      <SidebarMenuItem className="shrink-0">
        <SidebarMenuButton
          aria-label={jetzt > 0 ? `Aufgaben, ${jetzt} jetzt` : "Aufgaben"}
          onClick={() => {
            if (isMobile) setOpenMobile(false);
            void navigate({ to: "/aufgaben" });
          }}
          size="icon"
          title="Aufgaben"
        >
          <ListTodoIcon />
          {jetzt > 0 ? (
            <span
              aria-hidden
              className="absolute -top-0.5 -right-0.5 rounded-full bg-warning px-1 text-3xs font-medium text-background"
            >
              {jetzt}
            </span>
          ) : null}
        </SidebarMenuButton>
      </SidebarMenuItem>
      <SidebarMenuItem className="shrink-0">
        <Menu>
          <MenuTrigger
            render={
              <SidebarMenuButton aria-label="Design und Brain-Dump" size="icon" title="Design" />
            }
          >
            <PaletteIcon />
          </MenuTrigger>
          <MenuPopup align="start" side="top">
            <MenuGroup>
              <MenuGroupLabel>Design</MenuGroupLabel>
              <MenuRadioGroup value={aktiv?.id ?? ""} onValueChange={waehleDesign}>
                {DESIGNS.map((design) => (
                  <MenuRadioItem key={design.id} value={design.id}>
                    {design.name}
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
            </MenuGroup>
            <MenuSeparator />
            <MenuCheckboxItem checked={rainmeter} onCheckedChange={(an) => setRainmeter(an)}>
              Rainmeter-Karten mitschalten
            </MenuCheckboxItem>
            {rainmeter ? (
              <MenuGroup>
                <MenuGroupLabel>Bewegung der Karten</MenuGroupLabel>
                <MenuRadioGroup
                  value={bewegung}
                  onValueChange={(neu: string) => {
                    setBewegung(neu);
                    if (aktiv) void schalteRainmeter(aktiv.id, neu);
                  }}
                >
                  {BEWEGUNGEN.map((eintrag) => (
                    <MenuRadioItem key={eintrag.id} value={eintrag.id}>
                      {eintrag.name}
                    </MenuRadioItem>
                  ))}
                </MenuRadioGroup>
              </MenuGroup>
            ) : null}
            <MenuSeparator />
            <MenuCheckboxItem checked={formen} onCheckedChange={(an) => setFormen(an)}>
              Lange Prompts formen
            </MenuCheckboxItem>
            <MenuItem onClick={() => setPushOffen(true)}>Push aufs Handy…</MenuItem>
          </MenuPopup>
        </Menu>
      </SidebarMenuItem>
      <StimmeKnopf verbunden={verbunden} />
      {pushOffen ? <PushDialog onClose={() => setPushOffen(false)} /> : null}
    </>
  );
}
