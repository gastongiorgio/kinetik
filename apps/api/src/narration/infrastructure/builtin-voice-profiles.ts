import type { VoiceProfile } from '@kinetik/contracts';

const transcript =
  '¿Quieres aprender a ahorrar dinero? Recuerda que mejorar tus finanzas requiere pequeñas decisiones. Empieza hoy y construye un futuro mejor.';

const provenance = {
  type: 'SYNTHETIC',
  provider: 'OpenBMB',
  source: 'VoxCPM hosted demo',
  privateEvaluationAllowed: true,
  commercialUseStatus: 'PENDING_VERIFICATION'
} as const;

export const builtinVoiceProfiles = [
  {
    id: 'alejandro',
    version: 1,
    name: 'Alejandro',
    gender: 'MALE',
    locale: 'es-419',
    reference: {
      id: '7ed9aedd-4631-4b4e-8e98-f61b1d355101',
      checksum:
        'a669a63b4b56113664523334e5ec56b3b18c86fb780392b0d4a538d531fbc979',
      transcript
    },
    provenance: { ...provenance }
  },
  {
    id: 'valentina',
    version: 2,
    name: 'Valentina',
    gender: 'FEMALE',
    locale: 'es-419',
    reference: {
      id: 'd8fcfcda-099c-45e5-9d51-b9aca9112202',
      checksum:
        '6fea5923637d35a76594de1d88dc830f07690c1c88581393705423fe90fdcc58',
      transcript
    },
    provenance: { ...provenance }
  }
] satisfies readonly VoiceProfile[];
