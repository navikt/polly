import { FormikProps } from 'formik'
import { ICodelistProps } from '@/provider/kodeverkProvider'
import { IDpProcessFormValues } from '../../../constants'
import FieldLinja from '../../common/FieldLinja'
import { ModalLabel } from '../../common/ModalSchema'
import FieldProductTeam from '../../common/form/FieldProductTeam'
import FieldDpProcessDepartment from './FieldDpProcessDepartment'

type TFieldDpProcessAffiliationProps = {
  formikBag: FormikProps<IDpProcessFormValues>
  codelistUtils: ICodelistProps
}

const FieldDpProcessAffiliation = (props: TFieldDpProcessAffiliationProps) => {
  const { formikBag, codelistUtils } = props

  return (
    <>
      <div className='w-full'>
        <ModalLabel
          label='Avdeling'
          tooltip='Angi hvilken avdeling som har hovedansvar for behandlingen.'
        />
        <FieldDpProcessDepartment department={formikBag.values.affiliation.nomAvdelingId} />

        <div className='mt-3'>
          <ModalLabel
            label='Linja'
            tooltip='Dersom behandlingen utføres i linja, angi hvor i linja behandlingen utføres.'
          />
          <FieldLinja formikBag={formikBag} fieldName='affiliation' codelistUtils={codelistUtils} />
        </div>
      </div>

      <div className='w-full mt-2.5'>
        <ModalLabel
          label='Team (Oppslag i Teamkatalogen)'
          tooltip='Angi hvilke team som har forvaltningsansvaret for IT-systemene.'
          fullwidth={true}
        />
      </div>

      <div className='w-full'>
        <FieldProductTeam
          productTeams={formikBag.values.affiliation.team}
          fieldName='affiliation.team'
        />
      </div>
    </>
  )
}

export default FieldDpProcessAffiliation
