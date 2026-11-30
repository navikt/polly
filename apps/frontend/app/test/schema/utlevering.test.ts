import { utleveringSchema } from '../../components/common/schemaValidation'
import { EBehandlingsNivaa, IUtleveringFormValues } from '../../constants'
import '../config/schemaValidator'

describe('Utlevering', () => {
  const schema = utleveringSchema()

  const utlevering: () => IUtleveringFormValues = () => ({
    navn: 'name',
    formal: 'PURPOSE',
    utenforEuEos: {
      land: [],
    },
    legalBases: [],
    legalBasesOpen: false,
    processes: [
      {
        id: 'process-1',
        name: 'Process',
        behandlingsNivaa: EBehandlingsNivaa.VANLIG,
        number: 1,
        purposes: [],
        affiliation: {
          seksjoner: [],
          fylker: [],
          navKontorer: [],
          subDepartments: [],
          productTeams: [],
          products: [],
          disclosureDispatchers: [],
        },
        end: '2099-01-01',
        changeStamp: {
          lastModifiedBy: 'test',
          lastModifiedDate: '2099-01-01',
        },
      },
    ],
    behandlingIder: ['process-1'],
    unntakTaushetspliktVurdert: false,
    unntakTaushetspliktBeskrivelse: 'test',
  })

  it('Utlevering ok', () => {
    expect(utlevering()).toBeSchema(schema)
  })

  it('Utlevering errors', () => {
    expect({ ...utlevering(), navn: '' }).toBeSchemaErrorAt(schema, 'navn')
    expect({ ...utlevering(), formal: '' }).toBeSchemaErrorAt(schema, 'formal')
  })
})
