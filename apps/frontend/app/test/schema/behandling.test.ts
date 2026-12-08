import { EListName, NATIONAL_LAW_GDPR_ARTICLES } from '@/constants/codelistConstant'
import { behandlingSchema } from '../../components/common/schemaValidation'
import {
  EBehandlingsNivaa,
  EBehandlingsStatus,
  IBehandlingFormValues,
  ILegalBasisFormValues,
} from '../../constants'
import { addCode } from '../config/codelist'
import '../config/schemaValidator'

export const createBehandling = (): IBehandlingFormValues => ({
  navn: 'navn',
  behandlingsaktivitet: ['PURPOSE'],
  organisering: {
    team: [],
    nomAvdelingId: '',
    nomAvdelingNavn: '',
    seksjoner: [],
    fylker: [],
    navKontorer: [],
    system: [],
    linja: [],
    avsender: [],
  },
  behandlingsgrunnlag: new Array<ILegalBasisFormValues>(),
  behandlingsgrunnlagOpen: false,
  databehandling: {
    benyttesDatabehandler: true,
    databehandlere: [],
  },
  kiBruk: {
    benyttesKi: false,
    rolleBeskrivelse: 'test',
    gjenbrukesPersonopplysninger: false,
  },
  lagringsbehov: {
    lagringstidMnd: 2,
    lagresFra: 'august',
  },
  status: EBehandlingsStatus.UNDER_ARBEID,
  pvk: {
    begrunnelseForIngenPvk: [],
    innfortINav: true,
  },
  disclosures: [],
  behandlingsNivaa: EBehandlingsNivaa.VANLIG,
})

describe('Process', () => {
  const purposeList = [addCode(EListName.PURPOSE, 'PURPOSE')]

  const schema = behandlingSchema(purposeList)

  it('Process ok', () => {
    expect(createBehandling()).toBeSchema(schema)
  })

  it('Underordnet processes can be empty', () => {
    const behandling = { ...createBehandling(), underordnetBehandlinger: [] }
    expect(behandling).toBeSchema(schema)
  })

  it('Process purposes required', () => {
    const behandling = { ...createBehandling(), behandlingsaktivitet: [] }
    expect(behandling).toBeSchemaErrorAt(schema, 'behandlingsaktivitet')
  })

  it('Parent process required for underordnet process', () => {
    const behandling = { ...createBehandling(), behandlingsNivaa: EBehandlingsNivaa.UNDERORDNET }
    expect(behandling).toBeSchemaErrorAt(schema, 'overordnetBehandling')
  })

  it('Process status needs to be a type ProcessStatus', () => {
    const behandling = { ...createBehandling(), status: '' }
    expect(behandling).toBeSchemaErrorAt(schema, 'status')
  })

  it('Process disclosures required', () => {
    const behandling = { ...createBehandling(), disclosures: '' }
    expect(behandling).toBeSchemaErrorAt(schema, 'disclosures')
  })

  it('Process legalBasis', () => {
    let behandling = {
      ...createBehandling(),
      behandlingsgrunnlag: [
        { gdpr: NATIONAL_LAW_GDPR_ARTICLES[0], description: '', nationalLaw: '' },
      ],
    }
    expect(behandling).toBeSchemaErrorAt(schema, 'behandlingsgrunnlag[0].description')
    behandling = {
      ...createBehandling(),
      behandlingsgrunnlag: [
        { gdpr: NATIONAL_LAW_GDPR_ARTICLES[0], description: 'desc', nationalLaw: '' },
      ],
    }
    expect(behandling).toBeSchemaErrorAt(schema, 'behandlingsgrunnlag[0].nationalLaw')
    behandling = {
      ...createBehandling(),
      behandlingsgrunnlag: [
        { gdpr: NATIONAL_LAW_GDPR_ARTICLES[0], description: 'desc', nationalLaw: 'LAW_1' },
      ],
    }
    expect(behandling).toBeSchema(schema)
  })
})
