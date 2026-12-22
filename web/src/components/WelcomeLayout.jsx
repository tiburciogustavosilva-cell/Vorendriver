import { SceneBackdrop } from './home/Vehicle.jsx';

/** Entrada do app: o Vorn na estrada de um lado, o conteúdo do outro (no celular, um embaixo do outro). */
export default function WelcomeLayout({ mascot, children }) {
  return (
    <main className="welcome">
      <div className="welcome-art" aria-hidden="true">
        <SceneBackdrop />
        <img src={mascot} alt="" />
      </div>
      <div className="welcome-panel">
        <div className="welcome-content">{children}</div>
      </div>
    </main>
  );
}
