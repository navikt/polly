import { dpProcessSchema } from '../../components/common/schemaValidation'
import { IDpProcessFormValues } from '../../constants'
import '../config/schemaValidator'

const schema = dpProcessSchema()
const createDp: () => IDpProcessFormValues = () => ({
  name: 'name',
  dataProcessingAgreements: [],
  affiliation: {
    department: '',
    nomAvdelingId: '',
    nomAvdelingNavn: '',
    seksjoner: [],
    fylker: [],
    navKontorer: [],
    team: [],
    system: [],
    linja: [],
    avsender: [],
  },
  retention: {
    retentionMonths: 2,
    retentionStart: 'august',
  },
  subDataProcessing: {
    benyttesDatabehandler: true,
    databehandlere: [],
  },
})

test('dpProcess ok', () => {
  expect(createDp()).toBeSchema(schema)
})
