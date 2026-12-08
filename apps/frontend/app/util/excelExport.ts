import { utils, writeFile } from 'xlsx'
import { behandlingStatusText } from '../components/Behandling/Accordion/BehandlingData'
import { IBehandlingShortWithEmail } from '../constants'

const handleExcelExport = (behandlinger: IBehandlingShortWithEmail[], fileName: string) => {
  const newWorkBook = utils.book_new()

  const workSheetData: any[] = []

  behandlinger.forEach((p) => {
    const newBehandlingObject: any = {}

    newBehandlingObject['Behandling'] = p.behandlingsaktivitet[0].shortName + ': ' + p.navn
    newBehandlingObject['Avdeling'] = p.organisering.nomAvdelingNavn
    newBehandlingObject['Status'] = behandlingStatusText(p.status)
    newBehandlingObject['Felles behandlingsansvarlig'] = p.fellesBehandlingsansvarlig?.shortName
    newBehandlingObject['Sist endret av'] = p.changeStamp.lastModifiedBy
    newBehandlingObject['Email'] = p.lastModifiedEmail

    workSheetData.push(newBehandlingObject)
  })

  workSheetData.sort((a, b) => (a.name > b.name ? 1 : -1))

  utils.book_append_sheet(newWorkBook, utils.json_to_sheet(workSheetData))
  writeFile(newWorkBook, fileName + '.xlsx')
}
export default handleExcelExport
