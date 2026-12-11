import { APP_NAME, TEAM_LABEL } from "@/lib/env";

export const metadata = { title: `Privacidad · ${APP_NAME}` };

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-12 text-[16px] leading-relaxed">
      <h1 className="mb-1 text-[30px] font-bold tracking-tight">Política de privacidad</h1>
      <p className="mb-8 text-muted">
        {APP_NAME} · {TEAM_LABEL}
      </p>
      <div className="card space-y-4 p-6">
        <p>
          {APP_NAME} es una herramienta interna para organizar las tareas y la programación de contenido del equipo. Solo la usan personas
          aprobadas por el administrador.
        </p>
        <h2 className="pt-2 text-[19px] font-semibold">Qué datos guardamos</h2>
        <p>Nombre, correo, las tareas y contenidos que el equipo registra, y un historial de cambios.</p>
        <h2 className="pt-2 text-[19px] font-semibold">Google Calendar</h2>
        <p>
          Si conectas tu cuenta de Google, la app crea un calendario propio llamado “Contenido Aguardiente” y solo crea, edita o borra eventos
          dentro de ese calendario, para avisarte de los contenidos que te asignen. No lee ni modifica tus otros calendarios ni eventos. Puedes
          desconectarlo en cualquier momento desde “Mi cuenta” o desde la configuración de seguridad de tu cuenta de Google.
        </p>
        <h2 className="pt-2 text-[19px] font-semibold">Con quién se comparte</h2>
        <p>Con nadie. La información solo la ven los integrantes de tu equipo dentro de la app.</p>
        <h2 className="pt-2 text-[19px] font-semibold">Eliminar tus datos</h2>
        <p>Pídele al administrador del equipo que elimine tu cuenta; al hacerlo se borran tus datos y se desconecta Google Calendar.</p>
      </div>
    </main>
  );
}
