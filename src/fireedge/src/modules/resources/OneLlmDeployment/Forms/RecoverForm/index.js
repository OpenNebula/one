/* ------------------------------------------------------------------------- *
 * Copyright 2002-2026, OpenNebula Project, OpenNebula Systems               *
 *                                                                           *
 * Licensed under the Apache License, Version 2.0 (the "License"); you may   *
 * not use this file except in compliance with the License. You may obtain   *
 * a copy of the License at                                                  *
 *                                                                           *
 * http://www.apache.org/licenses/LICENSE-2.0                                *
 *                                                                           *
 * Unless required by applicable law or agreed to in writing, software       *
 * distributed under the License is distributed on an "AS IS" BASIS,         *
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.  *
 * See the License for the specific language governing permissions and       *
 * limitations under the License.                                            *
 * ------------------------------------------------------------------------- */
import { createForm } from '@UtilsModule'
import { useMemo } from 'react'
import PropTypes from 'prop-types'
import { FormProvider, useForm } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'
import { Box } from '@mui/material'
import {
  AlertDialog,
  FormWithSchema,
  ResourceActionConfirmation,
} from '@ComponentsModule'
import { T } from '@ConstantsModule'
import { FIELDS, SCHEMA } from './schema'

const RecoverForm = createForm(SCHEMA, FIELDS)

/**
 * @param {object} props - Dialog properties
 * @param {object[]} props.resources - Selected deployments
 * @param {Function} props.onSubmit - Recover the selected deployments
 * @param {Function} props.onClose - Close the dialog
 * @param {boolean} props.isLoading - Whether recovery is in progress
 * @returns {*} Deployment recovery dialog
 */
export const RecoverDialog = ({
  resources,
  onSubmit,
  onClose,
  isLoading,
  ...dialogProps
}) => {
  const { resolver, fields, defaultValues } = useMemo(() => RecoverForm(), [])
  const methods = useForm({
    defaultValues,
    resolver: yupResolver(resolver()),
  })

  return (
    <FormProvider {...methods}>
      <AlertDialog
        {...dialogProps}
        onClose={onClose}
        actionsProps={{
          cancel: {
            label: T.Cancel,
            onClick: onClose,
            isDisabled: isLoading,
          },
          confirm: {
            label: T.Recover,
            htmlType: 'submit',
            isDisabled: isLoading,
          },
        }}
        PaperProps={{
          component: 'form',
          noValidate: true,
          onSubmit: methods.handleSubmit(onSubmit),
        }}
      >
        <Box sx={{ display: 'grid', gap: 2 }}>
          <ResourceActionConfirmation
            description={T.DeploymentRecoverDescription}
            resources={resources}
            resourceType={T.Deployments}
          />
          <FormWithSchema cy="recover-deployments" fields={fields} />
        </Box>
      </AlertDialog>
    </FormProvider>
  )
}

RecoverDialog.propTypes = {
  resources: PropTypes.arrayOf(PropTypes.object),
  onSubmit: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
  isLoading: PropTypes.bool,
}

export default RecoverForm
