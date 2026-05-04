import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/auth.js';

export default function WelcomePage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();

  function goToAdmissionsCommittee() {
    if (user) navigate('/instructors');
    else navigate('/login');
  }

  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <div className="w-full max-w-3xl rounded-2xl border border-primary-900/60 bg-black p-8 text-center">
        <div className="stagger-item stagger-delay-1 text-5xl font-extrabold tracking-wide text-primary-300 md:text-6xl">
          BSTU Messenger
        </div>

        <div className="stagger-item stagger-delay-2 mx-auto mt-6 max-w-2xl text-base leading-relaxed">
          хочешь задать вопрос касаемо поступления, но не знаешь кому? нажав на кнопку, ты можешь выбрать любого члена приемной комиссии и побеседовать с ним лично!
        </div>

        <div className="mt-8">
          <div className="stagger-item stagger-delay-3 mb-3 text-sm font-medium text-primary-200">переходи сюда!</div>
          <button
            className="stagger-item stagger-delay-4 inline-flex items-center justify-center rounded-md bg-primary-600 px-6 py-3 text-base font-semibold text-white hover:bg-primary-700"
            type="button"
            onClick={goToAdmissionsCommittee}
          >
            перейти к чату с инструкторами
          </button>
        </div>

        <div className="mt-4">
          <a
            className="stagger-item stagger-delay-5 inline-flex items-center justify-center rounded-md border border-primary-900/60 bg-black px-6 py-3 text-base font-semibold text-primary-200 hover:bg-primary-950/20"
            href="https://belstu.by/"
            target="_blank"
            rel="noreferrer"
          >
            перейти на сайт БГТУ
          </a>
        </div>
      </div>
    </div>
  );
}

