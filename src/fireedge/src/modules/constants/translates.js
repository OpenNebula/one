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
module.exports = {
  /* pagination / stepper */
  Applications: 'Applications',
  InstalledApplications: 'Installed applications',
  Application: 'Application',
  InstallApplication: 'Install Application',
  SelectApplication: 'Select an application',
  ApplicationDefinitionError: 'Could not load the application definition.',
  ApplicationInstallabilityPending:
    'Wait for the application compatibility check to finish.',
  ApplicationNotInstallable:
    'This application cannot be installed in the selected K8s Cluster.',
  ApplicationCatalogueUnavailable:
    'The application catalogue is currently unavailable.',
  ApplicationMonitoringUnavailable:
    'Application monitoring is disabled or unavailable',
  ApplicationMonitoringUnavailableConcept:
    'Enable the monitoring feature on this K8s Cluster to view installed applications.',
  ApplicationInstallationRequiresMonitoring:
    'Enable the monitoring feature on this K8s Cluster to install applications.',
  ReleaseName: 'Release name',
  Dependencies: 'Dependencies',
  Uninstall: 'Uninstall',
  UninstallApplication: 'Uninstall application',
  UninstallApplicationConfirmation:
    'Uninstall this application from the K8s Cluster?',
  TargetNamespace: 'Target namespace',
  CreateNamespace: 'Create namespace if it does not exist',
  SuccessApplicationInstallStarted: 'Application installation started',
  ApplicationComponentsReady: '%s of %s components ready',
  ApplicationComponentsDeleted: '%s of %s components deleted',
  ViewLogInstructions: 'View log instructions',
  ApplicationLogInstructions: 'Application log instructions',
  ApplicationInstallationLogsHint:
    'Application installation logs for %s can be viewed using the cluster kubeconfig and the command below:',
  ErrorApplicationInstallation: 'Error installing application: %s',
  Back: 'Back',
  Previous: 'Previous',
  NumberPerPage: 'Number of rows per page',
  Of: 'of',
  DivideWindow: 'Divide Window',
  UnDivideWindow: 'Undivide Window',
  Next: 'Next',
  Sort: 'Sort',
  Asc: 'Asc',
  Desc: 'Desc',
  SortBy: 'Sort by',
  Filter: 'Filter',
  Filters: 'Filters',
  FilterBy: 'Filter by',
  StandardVMFilters: 'Standard VM filters',
  FilterByVMFieldsSupportedInSunstone:
    'Filter by VM fields already supported in Sunstone',
  AdvancedVMFilters: 'Advanced VM filters',
  AvailableWhenVMJSONFilteringSupported:
    'Availability depends on the database configured for this OpenNebula installation.',
  AdvancedVMFiltersUnavailable: 'Advanced VM filters unavailable',
  AdvancedVMFiltersUnavailableConcept:
    'Advanced VM filters are not supported by the database used in this OpenNebula installation. Standard VM filters can still be used.',
  TemplateAttributes: 'Template attributes',
  SearchableAttributesConfiguredByAdministrator:
    'Searchable attributes are configured by your administrator.',
  RemoveAttributeFilter: 'Remove attribute filter',
  AddAttributeFilter: 'Add attribute filter',
  ChooseAnAttribute: 'Choose an attribute',
  ChooseAnAttributeValidation: 'Choose an attribute.',
  SearchConfiguredAttributes: 'Search configured attributes',
  NoTemplateAttributesConfigured:
    'No template attributes are configured by your administrator.',
  AllConfiguredAttributesAdded: 'All configured attributes have been added.',
  AllFiltersMustMatch: 'All filters must match.',
  Operator: 'Operator',
  ChooseAnOperatorValidation: 'Choose an operator.',
  Minimum: 'Minimum',
  Maximum: 'Maximum',
  Between: 'Between',
  IsExactly: 'Is exactly',
  IsNot: 'Is not',
  GreaterThan: 'Greater than',
  LessThan: 'Less than',
  AtLeast: 'At least',
  AtMost: 'At most',
  StartsWith: 'Starts with',
  EndsWith: 'Ends with',
  Contains: 'Contains',
  MatchesPattern: 'Matches pattern',
  MinimumRequired: 'Minimum is required.',
  MinimumMustBeNumber: 'Minimum must be a number.',
  MinimumInvalidConfiguredFormat:
    'Minimum does not match the configured format.',
  MaximumRequired: 'Maximum is required.',
  MaximumMustBeNumber: 'Maximum must be a number.',
  MaximumInvalidConfiguredFormat:
    'Maximum does not match the configured format.',
  MinimumMustNotExceedMaximum: 'Minimum must not exceed maximum.',
  MaximumMustNotBeBelowMinimum: 'Maximum must not be below minimum.',
  FilterValueRequired: 'A value is required.',
  FilterValueCannotContainAmpersand: 'Value cannot contain &.',
  FilterValueMustBeNumber: 'Value must be a number.',
  FilterValueInvalidConfiguredFormat:
    'Value does not match the configured format.',
  FilterLabels: 'Filter labels',
  SearchLabels: 'Filter labels',
  FilterByLabel: 'Filter by label',
  First: 'First',
  Last: 'Last',
  ApplyLabels: 'Apply labels',
  Changes: 'changes',
  ChooseLabelVisibility: 'Choose who can see and use this label.',
  CreateNew: 'Create New',
  DeleteLabel: 'Delete label',
  DeleteLabelConcept:
    'Deleting a label will remove it from all its applied resources.',
  DeleteTheFollowingLabel: 'Delete the following label',
  EditLabel: 'Edit Label',
  ExampleProduction: 'e.g. production',
  Apply: 'Apply',
  Label: 'Label',
  UserLabels: 'User labels',
  UserLabelsConcept:
    'User labels are personal and only visible to the user who created them. They can be used to organize resources privately, and only the owner can apply, edit, or remove them.',
  GroupLabels: 'Group labels',
  GroupLabelVisibilityConcept: 'Shared with everyone in %s',
  GroupLabelsConcept:
    'Group labels are shared among all members of a group. They can be seen and used by any group member, but only group admins have the ability to apply, edit, or remove them.',
  Items: 'Items',
  LabelNameFormat:
    'Name must only contain alphanumeric characters, "-", "_" and no spaces',
  LabelNotFound: 'Label not found',
  LabelsConcept: 'Labels organize resources across all views.',
  ManageLabelsConcept:
    'Labels organize resources across all views. Group labels are shared with everyone in the group.',
  MissingLabelName: 'Missing label name',
  MyLabels: 'My Labels',
  NoLabels: 'No labels',
  Private: 'Private',
  PrivateLabelConcept: 'Only you can see and use it',
  SearchLabelsInput: 'Search labels',
  SelectParentLabel: 'Select a parent label',
  UpdatedLabel: 'Updated label',
  Visibility: 'Visibility',
  YourGroup: 'your group',
  NoContent: 'No Content',
  ThereIsNoContent: 'There is no content',
  NoAttributes: 'No attributes',
  NoAttributesDescription:
    'Enter a key and value, then click the + button to add a custom attribute.',
  NoSecurityGroupsToAdd: 'No security groups to add',
  NoSecurityGroupsToAddDescription:
    'There are no security groups available to attach to this NIC.',
  NoSecurityGroups: 'No security groups',
  SecurityGroupsWillAppearHere:
    'Security groups attached to this NIC will appear here.',
  All: 'All',
  On: 'On',
  Optional: 'Optional',
  ToggleAllSelectedCardsCurrentPage:
    'Toggle all selected cards in current page',
  ToggleFixedMenu: 'Toggle fixed menu',
  NumberOfResourcesSelected: 'All %s resources are selected',
  SelectAllResources: 'Select all %s resources',
  SelectAll: 'Select all',
  SelectOne: 'Select one',
  SelectOneOrMore: 'Select one or more',
  SelectAImage: 'Select a image',
  Placeholder: 'Placeholder',
  Enter: 'Enter',
  SelectADatastore: 'Select a datastore',
  ClearSelection: 'Clear selection',
  ResetFilters: 'Clear current search query, filters, and sorts',
  VmsClearErrors:
    'Clear error messages and warnings from selects Virtual Machines',
  ItemsTables: 'Displays the items as a Table',
  ItemsRow: 'Displays the items as a list',
  RowsPerPage: 'Rows per page',
  ResultsPerPage: 'Results per page',

  /* actions */
  Accept: 'Accept',
  Active: 'Active',
  Add: 'Add',
  AddRole: 'Add role',
  AddAction: 'Add action',
  Append: 'Append',
  Attach: 'Attach',
  AttachDisk: 'Attach disk',
  AttachImage: 'Attach image disk',
  AttachNic: 'Attach NIC',
  AttachVolatile: 'Attach volatile disk',
  BackToList: 'Back to %s list',
  Backup: 'Backup',
  Cancel: 'Cancel',
  Change: 'Change',
  ChangeGroup: 'Change group',
  ChangeOwner: 'Change owner',
  Clear: 'Clear',
  Copy: 'Copy',
  CopyLink: 'Copy link',
  CopyResourceLink: 'Copy resource link',
  CopyLinkManually: "Couldn't copy automatically. You can copy the link below.",
  Copied: 'Copied',
  ClickToCopy: 'Click to copy',
  ClickToRename: 'Click to rename',
  Confirm: 'Confirm',
  Commit: 'Commit',
  Clone: 'Clone',
  CloneSeveralTemplates: 'Clone several Templates',
  CloneTemplate: 'Clone Template',
  CloneSecGroup: 'Clone Security Group',
  CloneSecGroups: 'Clone Security Groups',
  Close: 'Close',
  Collapse: 'Collapse',
  Expand: 'Expand',
  Configuration: 'Configuration',
  Definition: 'Definition',
  CopiedToClipboard: 'Copied to clipboard',
  LinkCopied: 'Link copied',
  ResourceLink: 'Resource link',
  InvalidResourceLink: 'Invalid resource link',
  InvalidResourceLinkDescription:
    "The resource ID in this link isn't valid. Check the link with the person who sent it.",
  InvalidResourceLinkTypeDescription:
    "The resource type in this link isn't valid. Check the link with the person who sent it.",
  InvalidResourceLinkZoneDescription:
    "The zone ID in this link isn't valid. Check the link with the person who sent it.",
  ResourceUnavailable: 'Resource unavailable',
  OneKSServiceUnavailable: 'OneKS Service unavailable',
  ResourceUnavailableDescription:
    'This resource may have been removed, or you may not have permission to view it.',
  ResourceLoadFailed: 'Unable to load this resource',
  ResourceLoadFailedDescription:
    "We couldn't load %s. Your link is unchanged — try again.",
  VmTemplateListLoadFailed: 'Unable to load VM Templates',
  ResourceListLoadFailed: 'Unable to load %s',
  ResourceListLoadFailedDescription:
    "The list request failed. Your other work isn't affected.",
  GoToResourceList: 'Go to %s',
  ResourceUnavailableInView: 'Not available in the %s',
  ResourceUnavailableInViewDescription:
    "%s can't be opened in this View. Your administrator controls which Views you can use.",
  ResourceAvailableInView: 'Available in the %s',
  ResourceAvailableInViewDescription:
    "This resource isn't part of the %s. You can open it in the %s, which is assigned to you. Your access to the resource is checked again.",
  SwitchTo: 'Switch to %s',
  StayIn: 'Stay in %s',
  ResourceLinkZoneMismatch: 'This link is for another Zone',
  ResourceLinkZoneMismatchDescription:
    "The link points to Zone %s. You're working in %s. Switch Zone to open it — the same ID here would be a different resource.",
  ResourceLinkZoneUnavailable: 'Zone unavailable',
  ResourceLinkZoneUnavailableDescription:
    "This link points to Zone %s, which isn't available to your account. Ask the person who shared it, or your administrator.",
  ResourceLinkZoneLoadFailed: 'Unable to load zones',
  ResourceLinkZoneLoadFailedDescription:
    'Try again to check the zone in this link.',
  GoToDashboard: 'Go to Dashboard',
  Create: 'Create',
  CreateFromTemplate: 'Create from template',
  CreateDatastore: 'Create Datastore',
  CreateFile: 'Create File',
  CreateHost: 'Create Host',
  CreateImage: 'Create Image',
  CreateMarketplace: 'Create Marketplace',
  CreateMarketApp: 'Create App',
  CreateApp: 'Create App',
  CreateProvider: 'Create Provider',
  CreateSecurityGroup: 'Create Security Group',
  CreateServiceTemplate: 'Create Service Template',
  CreateVirtualRouterTemplate: 'Create Virtual Router Template',
  InstantiateServiceTemplate: 'Instantiate Service Template',
  InstantiateVirtualRouterTemplate: 'Instantiate Virtual Router Template',
  InstantiateVirtualRouter: 'Instantiate Virtual Router',
  CreateUser: 'Create User',
  UpdateUser: 'Update User',
  CreateVirtualNetwork: 'Create Virtual Network',
  CreateVirtualNetworkTemplate: 'Create Virtual Network Template',
  'vnet.create.selection.title': 'Create Virtual Network',
  'vnet.create.selection.subtitle':
    'Choose how you want to create the virtual network',
  'vnet.create.scratch.title': 'From scratch',
  'vnet.create.scratch.subtitle': 'Create a new Virtual Network manually',
  'vnet.create.template.title': 'From template',
  'vnet.create.template.subtitle':
    'Create a Virtual Network from an existing template',
  CreateVmTemplate: 'Create VM Template',
  CreateVDC: 'Create VDC',
  UpdateVDC: 'Update VDC',
  CreateBackupJob: 'Create BackupJob',
  Current: 'Current',
  CurrentGroup: 'Current group: %s',
  CurrentOwner: 'Current owner: %s',
  CurrentZone: 'Current Zone',
  Delete: 'Delete',
  DeleteAllImages: 'Delete all images',
  DeleteDb: 'Delete from database',
  DeleteScheduleAction: 'Delete schedule action: %s',
  DeleteSeveralTemplates: 'Delete several Templates',
  DeleteSeveralVirtualNetworks: 'Delete several Virtual Networks',
  DeleteVirtualRouter: 'Delete Virtual Router',
  DeleteVLANRule: 'Delete VLAN Rule',
  DeleteSeveralVirtualRouters: 'Delete several Virtual Routers',
  DeleteSomething: 'Delete: %s',
  DeletePlan: 'Delete',
  ApplyPlan: 'Apply',
  DeleteAddressRange: 'Delete Address Range',
  DeleteTemplate: 'Delete Template',
  DeleteVirtualNetwork: 'Delete Virtual Network',
  DeleteOtherSnapshots: 'This will delete all the other image snapshots',
  Deploy: 'Deploy',
  Deploying: 'Deploying',
  DeployServiceTemplate: 'Deploy Service Template',
  DeploymentTypes: 'Deployment Types',
  Deprovision: 'Deprovision',
  Detach: 'Detach',
  DetachRestricted:
    'You cannot delete this resource because it has restricted attributes on this template. Please, contact with your administrator.',
  DetachSomething: 'Detach: ',

  Disable: 'Disable',
  Disabled: 'Disabled',
  Dismiss: 'Dismiss',
  DiskSnapshotCreate: 'Disk snapshot create',
  DiskSnapshotRevert: 'Disk snapshot revert',
  DiskSnapshotDelete: 'Disk snapshot delete',
  Done: 'Done',
  Edit: 'Edit',
  Editable: 'Editable',
  ReadOnly: 'Read-only',
  EditSomething: 'Edit: %s',
  Enable: 'Enable',
  Enabled: 'Enabled',
  Failure: 'Failure',
  Finish: 'Finish',
  Flatten: 'Flatten',
  FlattenSnapshot: 'Flatten %s',
  Hold: 'Hold',
  Import: 'Import',
  Info: 'Info',
  Instantiate: 'Instantiate',
  InstantiateVmTemplate: 'Instantiate VM Template',
  InstantiateVnTemplate: 'Instantiate Network Template',
  Latest: 'Latest',
  LocateOnTable: 'Locate on table',
  Lock: 'Lock',
  Migrate: 'Migrate',
  MigrateLive: 'Migrate live',
  NotConfigured: 'Not configured',
  Off: 'Off',
  Offline: 'Offline',
  Flush: 'Flush',
  PerformAction: 'Perform action',
  ActionNotAllowedInCurrentView:
    'This action is not allowed in the current view',
  AllRoles: 'All roles',
  Pin: 'Pin',
  Poweroff: 'Poweroff',
  PoweroffHard: 'Poweroff hard',
  PressEscapeToCancel: 'Press Escape to cancel',
  Reboot: 'Reboot',
  RebootHard: 'Reboot hard',
  Recover: 'Recover',
  RecoverSeveralVMs: 'Recover several VMs',
  RecoverSeveralServices: 'Recover several services',
  RecoverService: 'Recover service',
  RecoverSomething: 'Recover: %s',
  Recreate: 'Recreate',
  Refresh: 'Refresh',
  Release: 'Release',
  ResourceVersion: 'Resource version',
  ChartVersion: 'Chart version',
  ReleaseIp: 'Release IP',
  Remove: 'Remove',
  Rename: 'Rename',
  RenameSomething: 'Rename: %s',
  Reschedule: 'Reschedule',
  Reserve: 'Reserve',
  Resize: 'Resize',
  ResizeRestricted:
    'You cannot resize the disk because its SIZE attribute is restricted. Please, contact with your administrator.',
  ResizeCapacity: 'Resize capacity',
  ResizeSomething: 'Resize: %s',
  Resume: 'Resume',
  Retry: 'Retry',
  Restore: 'Restore',
  Revert: 'Revert',
  RevertInfo: 'VM must be powered off in order to revert disk snapshots.',
  RevertSomething: 'Revert: %s',
  Save: 'Save',
  SaveAs: 'Save as',
  SaveAsImage: 'Save as Image',
  SaveAsTemplate: 'Save as Template',
  Search: 'Search',
  Select: 'Select',
  SelectCluster: 'Select Cluster',
  SelectClusters: 'Select Clusters',
  SelectDatastore: 'Select a Datastore to store the resource',
  SelectDatastoreImage: 'Select a Datastore',
  SelectDatastores: 'Select datastores',
  SelectDisk: 'Select disk',
  SelectDiskType: 'Select a disk type',
  SelectDriver: 'Select Provider driver',
  SelectDockerHubTag: 'Select DockerHub image tag (default latest)',
  SelectGroup: 'Select a group',
  SelectHost: 'Select Host',
  SelectHosts: 'Select Hosts',
  SelectMarketplace: 'Select Marketplace',
  SelectNetwork: 'Select a network',
  SelectVirtualNetworks: 'Select virtual networks',
  SelectVirtualNetworkTemplates: 'Select virtual network templates',
  SelectNewCluster: 'Select a new Cluster',
  SelectNewSecGroup: 'Select security group',
  SelectSecurityGroups: 'Select Security Groups',
  SelectProvider: 'Select Provider',
  SelectRequest: 'Select request',
  SelectTheNewDatastore: 'Select the new datastore',
  SelectTheNewGroup: 'Select the new group',
  SelectTheNewOwner: 'Select the new owner',
  SelectTheNewSecurityGroup: 'Select the new security group',
  SelectVms: 'Select VMs',
  SelectVmTemplate: 'Select a VM Template',
  SelectYourActiveGroup: 'Select your active group',
  EvcMode: 'EVC Mode',
  Share: 'Share',
  Show: 'Show',
  ShowAll: 'Show all',
  Creating: 'Creating',
  CreateLabel: 'New label',
  ManageLabels: 'Manage labels',
  ShowBelongingUser: 'Show all owned by the user',
  ShowBelongingUserAndGroups: 'Show all owned by the user or his groups',
  SignIn: 'Sign In Now',
  SignInRemote: 'Sign In with SAML service',
  SignOut: 'Sign Out',
  SnapshotCreate: 'Snapshot create',
  SnapshotRevert: 'Snapshot revert',
  SnapshotDelete: 'Snapshot delete',
  Stop: 'Stop',
  Submit: 'Submit',
  Success: 'Success',
  Suspend: 'Suspend',
  Take: 'Take',
  TakeSnapshot: 'Take snapshot',
  TakeSnapshotOf: 'Take snapshot: %s',
  TakeSnapshotSomething: 'Take snapshot: %s',
  Terminate: 'Terminate',
  TerminateHard: 'Terminate hard',
  Undeploy: 'Undeploy',
  UndeployHard: 'Undeploy hard',
  Unlock: 'Unlock',
  UnReschedule: 'Un-Reschedule',
  Unshare: 'Unshare',
  Update: 'Update',
  UpdateProvider: 'Update Provider',
  UpdateScheduleAction: 'Update schedule action: %s',
  UpdateServiceTemplate: 'Update Service Template',
  UpdateVirtualRouterTemplate: 'Update Virtual Router Template',
  UpdateVirtualNetwork: 'Update Virtual Network',
  UpdateVirtualNetworkTemplate: 'Update Virtual Network Template',
  UpdateVmConfiguration: 'Update VM Configuration',
  UpdatePlanConfiguration: 'Update Configuration',
  UpdateVmTemplate: 'Update VM Template',
  UpdateMarketplace: 'Update Marketplace',
  VMState: 'VM state',
  VMActions: 'VM actions',

  /* 1:1 VM ACTION NAME MAPPING */

  ATTACH_DISK_IMAGE: 'Attach image',
  ATTACH_DISK_VOLATILE: 'Attach volatile',
  ATTACH_NIC: 'Attach NIC',
  ATTACH_NIC_ALIAS: 'Attach NIC alias',
  ATTACH_PCI: 'Attach PCI',
  ATTACH_SEC_GROUP: 'Attach security group',
  BACKUP_CANCEL: 'Cancel backup',
  BACKUP_CONFIGURE: 'Configure backups',
  BACKUP_CREATE: 'Create backup',
  BACKUP_RESTORE: 'Restore backup',
  CHARTER_CREATE: 'Create charter actions',
  DEPLOY: 'Deploy',
  DETACH_DISK: 'Detach disk',
  DETACH_NIC: 'Detach NIC',
  DETACH_PCI: 'Detach PCI',
  DISK_SAVEAS: 'Save-as disk',
  HOLD: 'Hold',
  LOCK: 'Lock',
  MIGRATE: 'Migrate',
  MIGRATE_LIVE: 'Migrate live',
  MIGRATE_POFF: 'Poweroff migrate',
  MIGRATE_POFF_HARD: 'Poweroff migrate hard',
  POWEROFF: 'Poweroff',
  POWEROFF_HARD: 'Poweroff hard',
  REBOOT: 'Reboot',
  REBOOT_HARD: 'Reboot hard',
  RECOVER: 'Recover',
  RELEASE: 'Release',
  RESCHED: 'Reschedule',
  RESIZE_DISK: 'Resize disk',
  RESUME: 'Resume',
  SAVE_AS_TEMPLATE: 'Save as template',
  SCHED_ACTION_CREATE: 'Add scheduled action',
  SCHED_ACTION_DELETE: 'Delete scheduled action',
  SCHED_ACTION_UPDATE: 'Update scheduled action',
  SNAPSHOT_CREATE: 'Create snapshot',
  SNAPSHOT_DELETE: 'Delete snapshot',
  SNAPSHOT_DISK_CREATE: 'Create snapshot',
  SNAPSHOT_DISK_DELETE: 'Delete snapshot',
  SNAPSHOT_DISK_RENAME: 'Rename snapshot',
  SNAPSHOT_DISK_REVERT: 'Revert snapshot',
  SNAPSHOT_REVERT: 'Revert snapshot',
  STOP: 'Stop',
  SUSPEND: 'Suspend',
  TERMINATE: 'Terminate',
  TERMINATE_HARD: 'Terminate hard',
  UNDEPLOY: 'Undeploy',
  UNDEPLOY_HARD: 'Undeploy hard',
  UNLOCK: 'Unlock',
  UNRESCHED: 'Un-Reschedule',
  UPDATE_CONF: 'Update configuration',
  UPDATE_NIC: 'Update NIC',
  VMGROUP_ADD: 'Associate with VM Group',
  VMGROUP_DEL: 'Remove from VM Group',

  /* 1:1 SERVICE ACTION NAME MAPPING */

  ADD_ROLE: 'Add role',
  CHANGE_GROUP: 'Change group',
  CHANGE_MODE: 'Change permissions',
  CHANGE_OWNER: 'Change owner',
  DELETE: 'Delete',
  PERFORM_ACTION: 'Perform action',
  RECOVER_DELETE: 'Recover delete',
  RENAME: 'Rename',
  SCALE_ROLE: 'Scale role',

  /* 1:1 SERVICE ROLE ACTION NAME MAPPING */

  DISK_SNAPSHOT_CREATE: 'Create disk snapshot',
  DISK_SNAPSHOT_REVERT: 'Revert disk snapshot',
  DISK_SNAPSHOT_DELETE: 'Delete disk snapshot',

  // REMOTE
  SPICE: 'spice',
  VNC: 'vnc',
  SSH: 'ssh',
  RDP: 'rdp',
  FILE_RDP: 'file_rdp',
  FILE_VIRT_VIEWER: 'file_virt_viewer',

  /* questions */
  Yes: 'Yes',
  No: 'No',
  DoYouWantProceed: 'Do you want to proceed?',
  DoYouWantDeleteOp: 'Do you want to delete the optimization plan?',
  DoYouWantApplyOp: 'Do you want to apply the optimization plan?',
  DoYouWantDisableDRS: 'Do you want to disable OneDRS?',
  DefaultConfirmationTitle: 'Are you sure?',
  DefaultConfirmationBody:
    'Please confirm to continue. This action may not be reversible.',
  'resource.enable.confirmation':
    'The following resources will be enabled and made available for use.',
  'resource.disable.confirmation':
    'The following resources will be disabled and will no longer be available for use.',
  'resource.lock.confirmation':
    'The following resources will be locked and cannot be modified.',
  'resource.unlock.confirmation':
    'The following resources will be unlocked and can be modified.',
  'resource.delete.confirmation':
    'The following resources will be permanently deleted. This action cannot be undone.',
  'resource.remove.confirmation':
    'The following resources will be removed from this object. The resources themselves will not be deleted.',
  'resource.action.confirmation':
    'The selected action will be applied to the following resources.',
  'form.cancel.progress.confirmation':
    'If you continue, the current progress will be discarded.',
  'resource.persistent.confirmation':
    'The following resources will be marked as persistent. Changes will be preserved on the backing image.',
  'resource.nonPersistent.confirmation':
    'The following resources will be marked as non-persistent. Changes will not be preserved on the backing image.',
  'resource.recover.confirmation':
    'The following resources will be recovered so they can be managed again.',
  'resource.recoverDelete.confirmation':
    'The following resources will be recovered and then deleted. This action cannot be undone.',
  'resource.start.confirmation': 'The following resources will be started.',
  'resource.cancel.confirmation':
    'The running operation will be cancelled for the following resources.',
  'resource.offline.confirmation':
    'The following resources will be set offline and will not run new workloads.',
  'resource.flush.confirmation':
    'The following resources will be flushed by moving workloads away before disabling.',
  'resource.clone.confirmation':
    'The following resources will be cloned. Please review them before continuing.',
  'resource.detach.confirmation':
    'The following resources will be detached from their current object.',
  'resource.revert.confirmation':
    'The following resources will be reverted to the selected state.',
  'resource.flatten.confirmation':
    'The following resources will be flattened into the image.',
  'resource.retry.confirmation':
    'The following resources will retry the failed operation.',
  'resource.deprovision.confirmation':
    'The resources associated with the following items will be deleted.',
  'resource.affected': 'Affected resources:',

  /* Scheduling */
  Action: 'Action',
  Scheduled: 'Scheduled',
  Repeat: 'Repeat',
  Ends: 'Ends',
  Warning: 'Warning',
  Once: 'Once',
  ScheduleAction: 'Schedule action',
  ScheduledActions: 'Scheduled Actions',
  ScheduleActionType: 'Schedule action type',
  Charter: 'Charter',
  OneTimeAction: 'One time',
  PeriodicAction: 'Periodic',
  RelativeAction: 'Relative',
  Last30Minutes: 'Last 30 minutes',
  LastDay: 'Last day',
  LastWeek: 'Last week',
  LastMonth: 'Last month',
  DoneAgo: 'Done %s',
  NextInTime: 'Next in %s',
  FirstTime: 'First time %s',
  Mon: 'Mon',
  Monday: 'Monday',
  Tue: 'Tue',
  Tuesday: 'Tuesday',
  Wed: 'Wed',
  Wednesday: 'Wednesday',
  Thu: 'Thu',
  Thursday: 'Thursday',
  Fri: 'Fri',
  Friday: 'Friday',
  Sat: 'Sat',
  Saturday: 'Saturday',
  Sun: 'Sun',
  Sunday: 'Sunday',
  Daily: 'Daily',
  Weekly: 'Weekly',
  Monthly: 'Monthly',
  Yearly: 'Yearly',
  Hourly: 'Hourly',
  Years: 'years',
  Months: 'months',
  Weeks: 'weeks',
  Days: 'days',
  Hours: 'hours',
  Minutes: 'minutes',
  Seconds: 'seconds',
  EachHours: 'Each %s hours',
  AfterTimes: 'After %s times',
  Today: 'Today',
  Periodic: 'Periodic',
  Time: 'Time',
  TimeAfterTheVmIsInstantiated: 'Time after the VM is instantiated',
  PeriodType: 'Period type',
  GranularityOfAction: 'Granularity of the action',
  DayOfWeek: 'Day of week',
  DayOfMonth: 'Day of month',
  DayOfYear: 'Day of year',
  EachXHours: "Every 'x' hours",
  EndType: 'End type',
  DaysBetween0_6: 'Days should be between 0 (Sunday) and 6 (Saturday)',
  DaysBetween1_31: 'Days should be between 1 and 31',
  DaysBetween0_365: 'Days should be between 0 and 365',
  HoursBetween0_168: 'Hours should be between 0 and 168',
  WhenDoYouWantThisActionToStop: 'When do you want this action to stop?',
  HowManyTimesDoYouWantThisActionToExecute:
    'How many times do you want this action to execute?',
  NumberOfRepetitions: 'Number of Repetitions',
  In: 'in',
  WarningBefore: 'Warning before',
  Never: 'Never',
  Repetition: 'Repetition',
  Date: 'Date',

  /* footer */
  MadeWith: 'Made with',
  NotOfficiallySupport: 'Not Officially Supported',
  OfficiallySupport: 'Officially Supported',

  /* dashboard */
  InTotal: 'In Total',
  Used: 'Used',
  MyDashboard: 'My Dashboard',
  Greetings: 'Hey, ',
  CreateVM: 'Create VM',
  LimitProfileImage: 'the image must be less than 2 MB',

  /* Service Role VMs */
  NoRolesSelected: 'No roles selected',
  SelectRoleConcept: 'Select a role to manage the associated VMs',

  /* login */
  LogIn: 'Log in to your OpenNebula Account',
  Continue: 'Continue',
  EnforceTFAConcept:
    'Two-factor authentication is being enforced. Please add a mobile authenticator in order to sign in.',
  Username: 'Username',
  UsernamePlaceholder: 'Enter username',
  Password: 'Password',
  PasswordPlaceholder: 'Enter password',
  ConfirmPassword: 'Confirm Password',
  PasswordsMustMatch: 'Passwords must match',
  ChangePassword: 'Change password',
  ChangePasswordSuccess: 'Succesfully changed password',
  ChangePasswordAdminWarning:
    'Users oneadmin and serveradmin can not change theirs passwords using Sunstone.',
  ChangePasswordAdminWarningLink:
    'See OpenNebula documentation to get more details.',
  ChangePasswordLdapWarning:
    'Users with authentication driver LDAP can not change theirs passwords using Sunstone.',
  Token2FA: '2FA Token',
  GetAuthenticatorApp: 'Get authenticator app: ',
  GetAuthenticatorAppOnDevice:
    'Get an authenticator app on your phone or computer, e.g.:',
  ScanThisQr: 'Scan this Qr',
  ScanQrWithAuthenticatorApp:
    'Scan the QR code with your preferred authenticator app.',
  EnterVerificationCode: 'Enter the 6-digit code from your authenticator app',
  EnterGeneratedVerificationCode:
    'Enter the 6-digit code generated from your authenticator app.',
  TwoFactorAuthentication: 'Two Factor Authentication',
  TwoFactorAuthenticationRequired: 'Two-Factor Authentication Required',
  TwoFactorAuthenticationSetupRequired:
    'Your administrator requires 2FA to access your account. Complete this one-time setup to continue.',
  AuthenticationInstructions: 'Authentication Instructions',
  AuthenticationCode: 'Authentication Code',
  ActivateTFAAndContinue: 'Activate 2FA and Continue',
  AfterTFASetupCodeUsage:
    "After setup, you'll use this code each time you log in",
  RegisterAuthenticationApp: 'Register authentication App',
  AuthenticatorAppSunstone: 'Authenticator app (HOTP) [Legacy]',
  AuthenticatorApp: 'Authenticator app (HOTP)',
  KeepLoggedIn: 'Keep me logged in',
  KeepLast: 'Keep Last',
  KeepAliveID: 'Keepalive service ID',
  KeepAlivePass: 'Keepalive password',
  Credentials: 'Credentials',
  SwitchView: 'Switch view',
  SwitchRole: 'Switch role',
  ViewingAs: 'Viewing as',
  SwitchGroup: 'Switch group',
  TakeMeToTheAppGui: 'Take me to the %s GUI',

  /* errors */
  InvalidTfa: 'Invalid 2FA code',
  Low: 'Low',
  Medium: 'Medium',
  High: 'High',
  Error: 'Error',
  Debug: 'Debug',
  Message: 'Message',
  AllSeverities: 'All Severities',
  Outdated: 'Outdated',
  Updated: 'Updated',
  UpdatedJustNow: 'Updated just now',
  UpdatedMinuteAgo: 'Updated %s minute ago',
  UpdatedMinutesAgo: 'Updated %s minutes ago',
  UpdatedHourAgo: 'Updated %s hour ago',
  UpdatedHoursAgo: 'Updated %s hours ago',
  UpdatedDayAgo: 'Updated %s day ago',
  UpdatedDaysAgo: 'Updated %s days ago',
  Updating: 'Updating',
  Reserved: 'Reserved',
  Vrouter: 'Vrouter',
  SessionExpired: 'Sorry, your session has expired',
  WrongUsernamePassword: 'Wrong username or password',
  SomethingWrong: 'Something went wrong',
  CannotConnectOneFlow: 'Cannot connect to OneFlow server',
  CannotConnectOneForm:
    'Cannot connect to OneForm server, please verify that service is running.',
  CannotConnectOneKS:
    'Cannot connect to OneKS server, please verify that service is running.',
  ContactYourAdmin: 'Please contact your system administrator',
  NotFound: 'Not found',
  Notice: 'Notice',
  Note: 'Note',
  Timeout: 'Timeout',
  None: 'None',
  Empty: 'Empty',
  NoDataAvailable: 'There is no data available',
  ErrorsOcurred: '%s error(s) occurred',
  AttachNicSuccess: 'NIC attached successfully - Virtual machine #%s',
  DetachNicSuccess: 'NIC detached successfully - Virtual machine #%s',
  AttachVRouterNicSuccess: 'NIC attached successfully - Virtual router #%s',
  DetachVRouterNicSuccess: 'NIC detached successfully - Virtual router #%s',
  UpdatedNicSuccess: 'NIC updated successfully - Virtual machine #%s',
  AttachSecurityGroupSuccess:
    'Security group attached successfully - Virtual machine #%s',
  DetachSecurityGroupSuccess:
    'Security group detached successfully - Virtual machine #%s',
  AttachAliasSuccess: 'Alias attached successfully - Virtual machine #%s',
  DetachAliasSuccess: 'Alias detached successfully - Virtual machine #%s',
  AttachDiskSuccess: 'Disk attached successfully - Virtual machine #%s',
  DetachDiskSuccess: 'Disk detached successfully - Virtual machine #%s',
  ResizeDiskSuccess: 'Disk resized successfully - Virtual machine #%s',
  SaveAsDiskSuccess: 'Disk saved as image successfully - Virtual machine #%s',
  CreateDiskSnapshotSuccess:
    'Disk snapshot created successfully - Virtual machine #%s',
  RenameDiskSnapshotSuccess:
    'Disk snapshot renamed successfully - Virtual machine #%s',
  RevertDiskSnapshotSuccess:
    'Disk snapshot reverted successfully - Virtual machine #%s',
  DeleteDiskSnapshotSuccess:
    'Disk snapshot deleted successfully - Virtual machine #%s',
  CreateSnapshotSuccess: 'Snapshot created successfully - Virtual machine #%s',
  RevertSnapshotSuccess: 'Snapshot reverted successfully - Virtual machine #%s',
  DeleteSnapshotSuccess: 'Snapshot deleted successfully - Virtual machine #%s',
  CreateScheduleActionSuccess:
    'Schedule action created successfully - Virtual machine #%s',
  UpdateScheduleActionSuccess:
    'Schedule action updated successfully - Virtual machine #%s',
  DeleteScheduleActionSuccess:
    'Schedule action deleted successfully - Virtual machine #%s',
  CreateCharterSuccess:
    'Charter actions created successfully - Virtual machine #%s',
  ErrorUpdatingSecGroups: 'VMs in error. The Update to the latest rules failed',
  PendingUpdatingSecGroups: 'VMs waiting to be updated with the latest rules',
  Unknown: 'Unknown',
  UnknownError: 'Unknown Error',
  FlushNotEnoughHost:
    'There should be at least two hosts enabled in order to flush',
  HostIsEmpty: 'Host is empty',
  LoginFailed: 'Login failed',

  /* steps form */
  AdvancedOptions: 'Advanced options',
  AdvancedParams: 'Advanced Parameters',
  /* steps form - flow */
  ApplicationOverview: 'Application overview',
  Overview: 'Overview',
  WhereWillItRun: 'Where will it run?',
  ConfigureNetworking: 'Configure networking',
  TierDefinition: 'Tier definition',
  ConfigureTiers: 'Configure Tiers',
  ConfigurePolicies: 'Configure policies',
  ConfigureTemplate: 'Configure template',

  ConfigureConnection: 'Configure connection',
  Location: 'Location',
  ApplyRuleTo: 'Apply this rule to',
  AUser: 'A user',
  AGroup: 'A group',
  AllUsers: 'All users',
  ReservationTarget: 'Reservation target',
  CreateAppFrom: 'Create the app from',
  AddressRangeType: 'Address range type',
  HostPolicy: 'Host policy',
  DatastorePolicy: 'Datastore policy',
  HostPolicyPackingConcept:
    'Prefer hosts with more running VMs to consolidate workloads.',
  HostPolicyStripingConcept:
    'Prefer hosts with fewer running VMs to spread workloads.',
  HostPolicyLoadAwareConcept: 'Prefer hosts with more free CPU capacity.',
  DatastorePolicyPackingConcept:
    'Prefer datastores with less free space to consolidate disk images.',
  DatastorePolicyStripingConcept:
    'Prefer datastores with more free space to spread disk images.',
  AddressRangeIPv4Concept:
    'A range of IPv4 addresses, each with a MAC address.',
  AddressRangeDualStackConcept: 'A range with both IPv4 and IPv6 addresses.',
  AddressRangeIPv6Concept: 'A range of IPv6 addresses.',
  AddressRangeIPv6StaticConcept: 'A range of IPv6 addresses without SLAAC.',
  AddressRangeEthernetConcept:
    'A range of MAC addresses for Ethernet or DHCP networking.',
  BridgedDriverConcept: 'Connect virtual machines through a Linux bridge.',
  SecurityGroupsDriverConcept:
    'Use a Linux bridge with security group filtering.',
  Dot1QDriverConcept: 'Isolate virtual networks using 802.1Q VLANs.',
  VxlanDriverConcept: 'Create an overlay network using VXLAN.',
  OpenVSwitchDriverConcept: 'Connect virtual machines through Open vSwitch.',
  OpenVSwitchVxlanDriverConcept: 'Create a VXLAN overlay using Open vSwitch.',
  KvmHypervisorConcept: 'Kernel-based virtual machines',
  QemuHypervisorConcept: 'Software emulation through QEMU.',
  LxcHypervisorConcept: 'Linux system containers',
  DummyHypervisorConcept: 'Dummy hypervisor for development purposes',
  CustomHypervisorConcept: 'Use custom virtualization and monitoring drivers.',
  ImageDatastoreConcept: 'Stores virtual disk images',
  SystemDatastoreConcept: 'Stores virtual machine disks',
  FileDatastoreConcept: 'Stores files and kernels',
  BackupDatastoreConcept: 'Stores virtual machine backups.',
  MarketplaceImageSourceConcept: 'Choose an image to create an appliance',
  MarketplaceVmSourceConcept: 'Choose a virtual machine to create an appliance',
  MarketplaceVmTemplateSourceConcept:
    'Choose a VM template to create an appliance',
  ConfigureInputs: 'Configure inputs',
  UserInputs: 'User inputs',
  UserInputAlphanumeric: 'Must only contain alphanumeric characters and "_"',
  Log: 'Log',
  AddIP: 'Add IP',
  AddHost: 'Add Host',
  Cleanup: 'Cleanup',
  CleanupConcept: 'Delete all vms and images first, then delete the resources',
  Force: 'Force',
  ForceConcept: 'Force configure to execute',

  /* sections */
  Dashboard: 'Dashboard',

  /* sections - settings */
  Settings: 'Settings',
  Preferences: 'Preferences',
  ThemeMode: 'Theme mode',
  DataTablesStyles: 'DataTables Styles',
  Animations: 'Animations',
  Others: 'Others',
  AppliesTo: 'Applies to',
  AllowedOperations: 'Allowed operations',
  AffectedResources: 'Affected resources',
  Schema: 'Schema',
  Dark: 'Dark',
  Light: 'Light',
  System: 'System',
  Language: 'Language',
  StuckSidebar: 'Pin Sidebar',
  View: 'View',
  ViewMore: 'View more',
  ViewLess: 'View less',
  ViewSnapshots: 'View snapshots',
  DefaultZoneEndpoint: 'Default Endpoint',
  Endpoint: 'Endpoint',
  EndpointGRPC: 'Endpoint gRPC',
  LinkOtherConfigurationsUser: 'More user configurations',
  MessageLoginToken:
    'A login token acts as a password and can be used to authenticate with OpenNebula through  CLI, or the API',
  Expiration: 'Expiration, in seconds',
  LoginToken: 'Login Token',
  DisableDashboardAnimations: 'Disable dashboard animations',
  Token: 'Token',
  GetNewToken: 'Get a new token',
  ConfigurationUI: 'Configuration UI',
  ValidUntil: 'Valid until',
  Authentication: 'Authentication',
  AuthType: 'Authentication Type',
  Key: 'Key',
  SshKey: 'SSH key',
  SshPrivateKey: 'SSH private key',
  AddUserSshPrivateKey: 'Add user SSH private key',
  SshPassphraseKey: 'SSH private key passphrase',
  AddUserSshPassphraseKey: 'Add user SSH private key passphrase',
  Labels: 'Labels',
  NewLabelOrSearch: 'New label or search',
  LabelAlreadyExists: 'Label already exists',
  PressToCreateLabel: 'Press enter to create a new label',
  SavesInTheUserTemplate: "Saved in the User's template",
  NoLabelsOnList: 'You have not defined any labels, list is empty',
  SetupTFASuccesful: 'Authentication App successfully registered',
  SetupTFAError: 'Error registering Authentication App',
  SetupTFASuccesfulDeleted: 'Authentication App successfully deleted',
  SetupTFASuccesfulDeletedError: 'Error deleting Authentication App',

  /* sections - support */
  Support: 'Support',
  CommercialSupport: 'Commercial Support',
  CommercialSupportRequests: 'Commercial Support Requests',
  SupportInformation: `
  The Support Subscription provides expert integration and
  production support on supported platforms and include:
  `,
  DiagnosisResolutionBugFix: 'Problem diagnosis, resolution and bug fixing',
  SolveUnexpectedProblems:
    'Solving unexpected problems when using, installing or configuring the software',
  GuidanceEnvironment:
    'Guidance about tuning for optimal and scalable performance in your environment',
  AnswerHowToQuestions:
    'Answering “how to” questions related to standard and intended product usage',
  WorkArounds: 'Offering hints about how to go around missing features',
  AnswerQuestions:
    'Answering questions about product adaptation and integration',
  MoreInformation: 'For more info on support subscriptions, ',
  ClickHere: 'Click here',
  AdditionalHelpResources: 'Additional Help Resources',
  Documentation: 'Documentation',
  Community: 'Community',
  Email: 'Email',
  GetAnAccount: 'Get an account',
  Or: 'Or',
  SubmitRequest: 'Submit Request',
  SupportLogOut: 'Support log out',
  Created: 'Created',
  Severity: 'Severity',
  Category: 'Category',
  Resolution: 'Resolution',
  Severity4:
    'Severity 4. Usage, Design, Configuration, or Integration Question',
  Severity3:
    'Severity 3. Product Error: Low impact problem on a running production system',
  Severity2:
    'Severity 2. Product Error: High-impact impact problem on a running production system',
  Severity1:
    'Severity 1. Product Error: Catastrophic impact problem on a running production system',
  Subject: 'Subject',
  Status: 'Status',
  ProductError: 'Product error',
  IntegrationAssistance: 'Integration assistance',
  FeatureEnhancement: 'Feature enhancement',
  TechnicalAssistance: 'Technical assistance',
  Duplicate: 'Duplicate',
  WorksForMe: 'Works for me',
  LackOfInformation: 'Lack of information',
  WontFix: "Won't fix",
  Attachments: 'Attachments',
  Normal: 'Normal',
  Urgent: 'Urgent',
  Comment: 'Comment',
  Comments: 'Comments',
  WeSupportMarkdown: 'We support markdown',
  ResolutionTicket:
    'You should just use this. If you want to place the ticket as solved',
  AddComment: 'Add comment to close the ticket',
  MarkAsclosed: 'Please consider to this request resolved',
  ClosedSupportTicket: 'This ticket is closed',
  ClosedSupportTicketCannotComment:
    'Closed tickets cannot receive new comments',

  /* sections - system */
  User: 'User',
  Users: 'Users',
  Group: 'Group',
  Groups: 'Groups',
  PrimaryGroup: 'Primary Group',
  SecondaryGroups: 'Secondary Groups',
  VDC: 'VDC',
  VDCs: 'VDCs',
  ACL: 'ACL',
  ACLs: 'ACLs',
  Hook: 'Hook',
  CreateHook: 'Create hook',
  HookSearchPlaceholder: 'Search hooks...',
  HookApplyFilters: 'Apply filters',
  HookAllTypes: 'All types',
  HookAllResources: 'All resources',
  UpdateHook: 'Update hook',
  Hooks: 'Hooks',
  HookListName: 'hooks',
  HookTrigger: 'Trigger',
  HookTypeState: 'State change',
  HookTypeApi: 'API call',
  HookApiTag: 'API',
  HookAfterApiCall: 'After %s',
  HookVmEntersState: 'Any virtual machine enters %s',
  HookHostEntersState: 'Any host enters %s',
  HookImageEntersState: 'Any image enters %s',
  HookNetworkEntersState: 'Any virtual network enters %s',
  HookExecutionSettings: 'Execution settings',
  HookApiMethod: 'API method',
  HookEveryMatchingCall: 'Every matching API call',
  HookExecutionServer: 'Hook execution server',
  HookRemoteHost: 'Host associated with the event',
  HookDelivery: 'Delivery',
  HookStandardInput: 'Standard input',
  HookCommandLine: 'Command line',
  HookNoTimeout: 'No timeout',
  HookTimeoutSeconds: '%s seconds',
  HookLcmState: 'LCM state',
  HookDeleteNamed: 'Delete “%s”?',
  HookDeleteCommand:
    'Future matching events will no longer run %s. This action cannot be undone; an already running command may continue.',
  HookScopeDescription: 'Applies to: %s.',
  HookLoadForEditError:
    'Unable to load the hook. Reload to retry; a deleted hook will not be recreated.',
  HookUnknownType: 'Unrecognized hook type',
  HookUnknownTypeEditHint:
    'This hook can be inspected as a template, but structured editing is unavailable.',
  HookLockRestriction: 'The current lock level restricts changes to this hook.',
  HookLockedWhileEditing:
    'This hook is locked. Refresh its details before editing.',
  HookChangedWhileEditing:
    'This hook changed while you were editing. Your draft is preserved. Review the current hook before saving.',
  HookRemovedWhileEditing:
    'This hook was removed. Your changes cannot be saved because the original hook no longer exists.',
  HookDraftPreserved: 'The request failed. Your draft has been preserved.',
  HookConfigurationSavedButRenamingFailed:
    'Configuration saved, but renaming failed.',
  HookRequestFailed: 'Request failed.',
  HookSaveResultUncertain:
    'The result is uncertain. Check the list before attempting another write.',
  HookReturnToHooks: 'Return to Hooks',
  HookActionNotPermitted: 'Your current view does not permit this action.',
  HookRetryDelete: 'Retry delete',
  HookDeleteHook: 'Delete hook',
  HookDeleteError: 'The hook could not be deleted',
  HookDeleteErrorDescription:
    'The server could not complete the request. The hook remains visible until deletion is confirmed.',
  HookEveryCall: 'Every call',
  HookEveryMatchingResource: 'Every matching resource',
  HookUnavailable: 'Unavailable',
  HookLastExecution: 'Last execution',
  HookLoadDetailsError:
    'Unable to load this hook. It may have been deleted or access may have changed. Use Refresh to retry.',
  HookDeleteSelectedHooks: 'Delete selected hooks',
  HooksSelected: '%s hooks selected',
  HookBulkDeleteDescription:
    'Future matching events will no longer start these hooks. Already running commands may continue.',
  HookBulkDeletePartialFailure:
    'Some hooks could not be deleted. Failed hooks remain selected.',
  HookRefreshError: 'The list could not be refreshed',
  HookCachedListDescription:
    'Showing the last loaded data. Try refreshing again.',
  HookCommandOrScriptPath: 'Command or script path',
  HookCommandHint:
    'Use a command or script already present where the hook runs.',
  HookCommandTooltip:
    'Use an absolute path or a path relative to the hook directory configured for the execution location. The command or script must already exist and be executable there.',
  HookArgumentsTooltip:
    'Separate arguments with spaces. Use $API as an argument for API call details or $TEMPLATE for the resource template on a state change. Both variables provide Base64-encoded XML.',
  HookApiArgumentHint: '$API passes the API event payload.',
  HookStateArgumentHint: '$TEMPLATE passes the resource template.',
  HookExecutionLocation: 'Execution location',
  HookExecutionLocationTooltip:
    'Run the command on the Hook Execution Manager server or on the host associated with the event.',
  HookHostRunningTheVirtualMachine: 'Host running the virtual machine',
  HookArgumentDelivery: 'Argument delivery',
  HookArgumentDeliveryTooltip:
    'Command line passes the values as arguments to the script. Standard input lets the script read them from stdin.',
  HookTimeoutHint:
    'Enter a positive whole number of seconds. Leave empty for no timeout.',
  HookAdvancedSettings: 'Advanced settings',
  HookRequired: 'Required',
  HookInvalidTimeout: 'Use a positive integer in seconds, or leave empty',
  HookEvent: 'Event',
  HookChangesApplyToFutureMatchingEvents:
    'Changes apply to future matching events',
  HookAutomaticExecutionWarning:
    'This hook can run automatically after creation',
  HookChangedFields: 'Changed fields',
  HookEditTrigger: 'Edit trigger',
  HookEditExecution: 'Edit execution',
  HookViewTemplate: 'View template',
  HookTemplatePreview: 'Hook template',
  HookTemplatePreviewDescription:
    'Read-only preview of the configuration to be submitted.',
  HookCopyTemplate: 'Copy template',
  HookTemplateCopied: 'Template copied',
  HookTemplateCopiedDescription:
    'The exact configuration is on your clipboard.',
  HookCopyTemplateError: 'Could not copy the template.',
  HookRenameDescription:
    'Name changes use a separate request. Configuration and rename can succeed independently.',
  HookTriggeringHost: 'Triggering host',
  HookEveryMatchingVirtualMachine: 'Every matching virtual machine',
  HookEveryMatchingHost: 'Every matching host',
  HookEveryMatchingImage: 'Every matching image',
  HookEveryMatchingVirtualNetwork: 'Every matching virtual network',
  HookScriptRequired: 'The script must already exist',
  HookScriptRequiredDescription:
    'Creating a hook does not install its script. Use a command already present where the hook runs.',
  HookType: 'Hook type',
  HookTypeTooltip:
    'API call runs the hook after the selected API method is called. State change runs it when a resource enters the selected state.',
  HookVmEventTooltip:
    'Choose a predefined virtual machine event such as Running, or choose Custom to specify the state and LCM state.',
  HookStateTooltip:
    'The hook runs when the resource enters this state. For a virtual machine, the LCM state must also match.',
  HookLcmStateTooltip:
    'The Life Cycle Manager state describes the current phase of the virtual machine, such as Prolog or Running.',
  HookSelectAType: 'Select a type',
  HookResourceType: 'Resource type',
  HookSelectAResource: 'Select a resource',
  HookSelectAState: 'Select a state',
  HookSelectAnEvent: 'Select an event',
  HookSelectAnLCMState: 'Select an LCM state',
  HookEnterAName: 'Enter a name.',
  HookInvalidName:
    'Use a name of at most 128 UTF-8 bytes without reserved characters.',
  HookInvalidApiMethod:
    'Enter a supported API method, for example one.user.allocate.',
  HookSelectAValidState: 'Select a valid state.',
  HookImageUsedPersistent: 'Used (persistent)',
  HookImageLockedUsed: 'Locked (used)',
  HookImageLockedUsedPersistent: 'Locked (used, persistent)',
  HookNetworkLockedCreating: 'Locked (creating)',
  HookNetworkLockedDeleting: 'Locked (deleting)',
  HookUnknownTypeTemplateHint:
    'The configuration can be inspected as a template. Structured editing is unavailable.',
  HookConfiguration: 'Hook configuration',
  HookReadOnlyTemplateDescription:
    'Read-only configuration. Script contents are managed on the execution server.',
  HookResult: 'Result',
  HookExitCode: 'Exit code',
  HookNoExecutions: 'No executions',
  HookExecutionHistory: 'Execution history',
  HookExecutionSelectionHint:
    'Select an execution to view its details, standard output and standard error',
  HookHistoryLoadError:
    'Execution history could not be loaded. Refresh to retry.',
  HookHistoryRetentionDescription:
    'Showing retained execution records. History is limited by configured log retention.',
  HookExecutionDetails: 'Details',
  HookExecutionOutput: 'Output',
  HookCopyOutput: 'Copy output',
  HookDecodedArguments: 'Arguments (decoded)',
  HookNoArguments: 'No arguments',
  HookNoStdout: 'No standard output',
  HookNoStderr: 'No error output',
  HookStandardOutput: 'Standard output',
  HookStandardError: 'Standard error',
  HookExecutions: 'Executions',
  HookNoRecords: 'No records',
  HookSucceeded: 'Succeeded',
  HookUnableToDecodeStoredOutput: '[Unable to decode stored output]',
  DatastoreSize: 'Datastore Size',
  VMCount: 'VM Count',
  NetworkLeases: 'Network Leases',
  ImageRVMS: 'Image RVMS',
  Quota: 'Quota',
  Accounting: 'Accounting',
  VMQuota: 'VM Quota',
  DatastoreQuota: 'Datastore Quota',
  NetworkQuota: 'Network Quota',
  ImageQuota: 'Image Quota',
  ResourceIds: 'Resource IDs',
  ClusterIds: 'Cluster ID',
  ResourceIdsConcept: 'Select or type a Resource ID',
  ClusterIdsConcept: 'Select or type a Cluster ID',
  ResourceIdsInvalid:
    'Invalid format or duplicate ID. Please enter a positive number.',
  QuotaControls: 'Quota Controls',
  RunningMemory: 'Running Memory',
  RunningCPU: 'Running CPU',
  PciDevices: 'PCI Devices',
  RunningPciDev: 'Running PCI Devices',
  NicDevices: 'NIC Devices',
  RunningNic: 'Running NIC Devices',
  RunningCPULower: 'Running Cpu',
  SystemDiskSize: 'System Disk Size',
  CPU: 'CPU',
  VCPU: 'vCPU',
  VcpuUnits: 'vCPU units',
  CPULower: 'Cpu',
  QuotaHelpTitle: 'How to use Quota Controls',
  QuotaHelpStep1: 'Select the quota type from the dropdown.',
  QuotaHelpStep2: '(Optional) Individual Resource Quotas.',
  QuotaHelpStep2Tooltip: 'enter Resource IDs over which this quota will apply',
  QuotaHelpStep3: 'Select identifiers for the quota.',
  QuotaHelpStep3Tooltip:
    'this further qualifies the quota type to a more specific attribute',
  QuotaHelpStep4: 'Enter the value for the selected quota.',
  QuotaHelpStep5: 'Click Apply to set the quotas.',
  GroupBy: 'Group By',
  ChartType: 'Chart Type',
  LineChart: 'Line Chart',
  BarChart: 'Bar Chart',
  AreaChart: 'Area Chart',
  TableChart: 'Table Chart',
  CPUHours: 'CPU Hours',
  MemoryGBHours: 'Memory GB Hours',
  DiskMBHours: 'Disk MB Hours',
  ExportCSV: 'Export as CSV',
  ExportPDF: 'Export as PDF',
  Export: 'Export',
  TotalCost: 'Total Cost',
  Month: 'Month',
  AuthenticationDriver: 'Authentication driver',
  EditPublicSSHKey: 'Edit Public SSH Key',
  EditPrivateSSHKey: 'Edit Private SSH Key',
  EditSSHKeyPassphrase: 'Edit SSH Key Passphrase',
  SaveChanges: 'Save Changes',
  PasteSSHKey: 'Paste your SSH Key here...',
  PastePrivateSSHKey: 'Paste your Private SSH Key here...',
  EnterPassphrase: 'Enter your passphrase...',
  AllVnets: 'Apply to all vnets',

  /* DRS */
  Drs: 'OneDRS',
  DrsRecommendations: 'OneDRS Recommendations',
  PreventDrsMigrations: 'Prevent OneDRS migrations',
  PreventDrsMigrationsConcept:
    'Keeps affected VMs on their current host during automatic OneDRS optimization. Manual migrations remain available.',
  DrsInterval: 'Cluster is optimized every',
  DrsManualInterval: 'Cluster has to be manually optimized.',
  EnableDrs: 'Enable OneDRS',
  DisableDrs: 'Disable',
  BalanceWeights: 'Balance Weights',
  AutomationManual:
    'OneDRS will not move VMs, you will need to manage moving and distributing your VMs independently.',
  AutomationPartial:
    'OneDRS provides migration recommendations -- user interaction is required to apply those recommendations.',
  AutomationFull:
    'OneDRS will automatically move VMs without your validation, based on the load on the hosts.',
  PolicyBalance:
    'Minimize contention and balance computing capacity by cluster to deliver optimized performance for hosts and virtual machines',
  PolicyPack:
    'Optimize power consumption or hybrid cloud cost dynamically. If the overall workload decreases, some of the physical servers can be temporarily powered-down (stopped if hybrid) and the workload consolidated.',
  AutomationEnabled: 'Automation is enabled. Manual actions are disabled.',
  /* Balance Weight Tooltips */
  CpuUsageWeightConcept:
    'Relative importance of the CPU usage across the hosts.',
  CpuWeightConcept: 'Relative importance of the requested CPU across the hosts',
  MemoryWeightConcept:
    'Relative importance of the requested memory across the hosts',
  StorageWeightConcept:
    'Relative importance of storage space utilization across the datastores',
  DiskWeightConcept: 'Relative importance of the disk usage across the hosts',
  NetWeightConcept: 'Relative importance of the network usage across the hosts',
  PredictiveWeightConcept:
    'Controls how much DRS relies on predicted resource usage when computing the optimization plan: 0 – Use only current monitored metrics. 1 – Use only predicted metrics. 0–1 – Blend monitored and predicted values. Higher values make DRS more proactive by anticipating future workload changes.',
  MigrationThresholdConcept:
    'Maximum number of migrations performed during a single optimization cycle. This limit applies to all migrations combined, including host and datastore migrations.',
  MigrationThresholds: 'Migration thresholds',
  HostMigrationThreshold: 'Host migrations',
  HostMigrationThresholdConcept:
    'Maximum number of host migrations performed during a single optimization cycle. Host migrations count towards the overall migration threshold.',
  DsMigrationThreshold: 'Datastore migrations',
  DsMigrationThresholdConcept:
    'Maximum number of datastore migrations performed during a single optimization cycle. Datastore migrations count towards the overall migration threshold.',
  DRSPolicyConcept:
    'Selects the optimization objective for the cluster: Pack – Consolidate VMs onto fewer hosts to reduce the number of active servers and save energy. Balance – Distribute workloads across hosts to minimize resource contention and improve performance.',
  DRSAutomationConcept:
    'Determines how DRS applies optimization recommendations: Manual – Generate recommendations only. Migrations must be approved manually. Partial – Generate migration plans automatically, but require administrator approval before execution. Full – Automatically generate and execute migration plans.',

  /* sections - infrastructure */
  Cluster: 'Cluster',
  Clusters: 'Clusters',
  Host: 'Host',
  HostId: 'Host ID',
  Hosts: 'Hosts',
  NumberOfHosts: 'Number of hosts',
  Infrastructure: 'Infrastructure',
  Zone: 'Zone',
  Zones: 'Zones',
  Vnet: 'Vnet',
  Vnets: 'Vnets',
  NumberOfVnets: 'Number of vnets',
  OneformTags: 'Tags',
  Providers: 'Providers',
  Provisions: 'Provisions',
  NumberProvisions: 'Number of associated provisions',
  AssociatedProvisions: 'Associated Provisions',
  'attribute.delete.confirmation':
    'The selected attribute will be deleted. This cannot be undone.',
  'vm.delete.confirmation':
    'The selected VMs will be removed using the `terminate` action. This cannot be undone.',
  'user.delete': 'Delete users',
  'user.delete.confirmation':
    'The listed users will be permanently deleted. This cannot be undone.',
  'template.delete.confirmation':
    'The selected templates will be permanently deleted. This cannot be undone.',
  'marketplace.delete.confirmation':
    'The selected marketplace will be permanently deleted. This cannot be undone.',
  'marketplace.app.delete.confirmation':
    'The selected marketplace app will be permanently deleted. This cannot be undone.',
  'network.template.delete.confirmation':
    'The selected network template will be permanently deleted. This cannot be undone.',
  'securitygroup.delete.confirmation':
    'The selected security groups will be permanently deleted. This cannot be undone.',
  'cluster.create.selection.head': 'Creating New Cluster',
  'cluster.create.selection.title': 'Choose Your Cluster Type',
  'cluster.create.selection.subtitle':
    'Select how you want to create the cluster.',
  'cluster.create.opennebula.title': 'Define a Cluster',
  'cluster.create.opennebula.subtitle':
    'Organize existing OpenNebula resources into a logical group.',
  'cluster.create.opennebula.help': 'More info in OpenNebula Documentation.',
  'cluster.create.provider.title': 'Install a new Cloud Cluster',
  'cluster.create.provider.subtitle':
    'Provision and configure resources from a cloud provider.',
  'cluster.create.provider.help': 'More info in OpenNebula Documentation.',
  'cluster.create.onpremise.title': 'Install a new On-Premise Cluster',
  'cluster.create.onpremise.subtitle':
    'Install and configure on-premises hosts from scratch.',
  'cluster.create.onpremise.help': 'More info in OpenNebula Documentation.',
  'cluster.deployment_conf': 'Deployment configurations',
  'cluster.form.create.general.help.title': 'Cluster',
  'cluster.form.create.general.help.paragraph.1.1':
    'Clusters group together hosts, datastores and virtual networks that are configured to work together. A cluster is used to:',
  'cluster.form.create.general.help.paragraph.1.2':
    'Ensure that VMs use resources that are compatible.',
  'cluster.form.create.general.help.paragraph.1.3':
    'Assign resources to user groups by creating Virtual Private Clouds.',
  'cluster.form.create.general.help.paragraph.2':
    'Please, select a name for the cluster',
  'cluster.form.create.help.link':
    'See OpenNebula documentation to get more details about clusters.',
  'cluster.form.create.hosts.help.title': 'Hosts',
  'cluster.form.create.hosts.help.paragraph.1':
    'Please, select one or more hosts in the hosts table. Hosts are not mandatory, so you can skip this step.',
  'cluster.form.create.hosts.help.paragraph.2':
    'Remember that hosts can be in only one cluster at a time so if a host it is added to this cluster, it will be removed from any other cluster.',
  'cluster.form.create.vnets.help.title': 'Virtual Networks',
  'cluster.form.create.vnets.help.paragraph.1':
    'Please, select one or more virtual networks in the virtual networks table. Virtual networks are not mandatory, so you can skip this step.',
  'cluster.form.create.vnets.help.paragraph.2':
    'Virtual networks can be added to multiple clusters. This means that any host in those clusters is properly configured to use leases from those virtual networks.',
  'cluster.form.create.datastores.help.title': 'Datastores',
  'cluster.form.create.datastores.help.paragraph.1':
    'Please, select one or more datastores in the datastores table. Datastores are not mandatory, so you can skip this step.',
  'cluster.form.create.datastores.help.paragraph.2':
    'Datastores can be added to multiple clusters. This means that any host in those clusters is properly configured to run VMs using images from those datastores.',
  'cluster.form.create.datastores.help.paragraph.3':
    'Remember that in order to create a complete environment where the scheduler can deploy VMs, your clusters need to have at least one System Datastore.',
  'host.form.create.general.name':
    'FQDN or IP that OpenNebula can use to reach the hypervisor host',
  'host.form.create.general.name.tooltip':
    "Please make sure the OpenNebula front-end can ssh passwrodlessly to the host using the 'oneadmin' user",
  'cluster.create.provisioning.description':
    'OneForm is automatically provisioning your cloud infrastructure. This typically takes 5-10 minutes.',
  'oneformtags.info':
    'Optional key-value pairs applied to OpenNebula and cloud resources.',
  'oneform.info.more': 'See OpenNebula documentation to get more details ',
  'oneks.info.more': 'See OpenNebula documentation to get more details ',
  'oneform.info.more.link': 'about OneForm service configuration.',
  'oneks.info.more.link': 'about OneKS service configuration.',
  'cluster.vnet.del.ip': 'Delete IP range',
  'oneform.deploymentConf.info': 'Select the deployment configuration:',
  'oneform.deploymentConf.info.link':
    'See OpenNebula documentation to get more details',
  'oneform.deploymentConf.error':
    'Select one deployment configuration to continue.',
  'oneform.provision.delete':
    'This will delete the cluster and all the created resources in the cloud provider and in OpenNebula.',
  Monitored: 'Monitored',
  Unreachable: 'Unreachable',

  /* sections - network */
  Network: 'Network',
  Networks: 'Networks',
  VirtualNetwork: 'Virtual network',
  VirtualNetworks: 'Virtual networks',
  IPsInUse: 'IPs in use',
  NoNetworksYet: 'No networks yet',
  NoNetworksInService: 'This service does not currently have any networks',
  RoleNetwork: 'Role Network',
  RoleNetworks: 'Role Networks',
  NetworkTemplate: 'Network Template',
  NetworkTemplates: 'Network Templates',
  NetworkTopology: 'Network topology',
  NetworksTopologies: 'Networks topologies',
  SecurityGroup: 'Security group',
  SecurityGroups: 'Security groups',
  SecurityGroupDetails: 'Security Group Details',
  UnbindSecurityGroupSuccess: 'Security group deleted from the VNET',
  BindSecurityGroupSuccess: 'Security group added succesfully to the VNET',
  NoNetworksInMonitoring:
    'There is currently no network monitoring information associated with this VM',

  /* sections - vdc */
  Resources: 'Resources',
  SelectAllResourcesFromZone: 'Select all %s resources from %s zone (Zone #%s)',

  /* sections - storage */
  Backups: 'Backups',
  NoBackups: 'No backups',
  VmBackupsWillAppearHere:
    'Backups created for this virtual machine will appear here.',
  BackupDatastore: 'Backup Datastore',
  BackupRestored: 'Backup restored',
  BackupJobRefresh:
    'There are machines in outdated, you can refresh to see if the backups are already done',
  Datastore: 'Datastore',
  DatastoreDriver: 'Datastore driver',
  Datastores: 'Datastores',
  TotalSize: 'Total size',
  OnDatastores: 'on datastores',
  NumberOfDatastores: 'Number of datastores',
  Image: 'Image',
  Images: 'Images',
  File: 'File',
  Files: 'Files',
  FileTooLarge: 'File too large',
  Marketplace: 'Marketplace',
  Marketplaces: 'Marketplaces',
  App: 'App',
  Apps: 'Apps',
  Os: 'Operating system image',
  Cdrom: 'Readonly CD-ROM',
  Datablock: 'Generic storage datablock',
  Path: 'Path/URL',
  ImagePath: 'Path in OpenNebula server or URL',
  Upload: 'Upload',
  ErrorUpload: 'Error Upload',
  EmptyDisk: 'Empty disk image',
  ImageSize: 'Image size, in Megabytes',
  ImageSizeUnit: 'Image size',
  Vd: 'Virtio',
  Sd: 'SCSI/SATA',
  Hd: 'Parallel ATA (IDE)',
  CustomBus: 'Custom bus',
  Fs: 'Fs',
  CustomFormat: 'Custom Format',
  Running: 'Running',
  DoNotRestoreNICAttributes: 'Do not restore NIC attributes',
  DoNotRestoreIPAttributes: 'Do not restore IP attributes',
  RestoreIndividualDisk: 'Restore individual disk',
  Full: 'Full',
  Increment: 'Increment',
  Increments: 'Increments',
  Incremental: 'Incremental',
  Mode: 'Mode',
  ResetBackup: 'Reset',
  IncrementMode: 'Increment Mode',
  IncrementId: 'Increment ID',
  RestoreBackup: 'Restore backup',
  RestoreVm: 'Restore VM',
  BackupJobs: 'BackupJobs',
  BackupJob: 'BackupJob',

  /* storage backends */
  StorageBackend: 'Storage backend',
  DatastoreType: 'Datastore type',
  FilesystemShared: 'Filesystem - shared mode',
  FilesystemSSH: 'Filesystem - local-SSH mode',
  Ceph: 'Ceph',
  LVM: 'LVM',
  NETAPP: 'NetApp',
  RawDeviceMapping: 'Raw device mapping',
  StorageRestic: 'Backup - Restic',
  StorageRsync: 'Backup - RSync',

  /* datastore */
  Transfer: 'Transfer',
  TransferDriver: 'Transfer driver',
  CustomDSMAD: 'Custom DS_MAD',
  CustomTMMAD: 'Custom TM_MAD',
  Filesystem: 'Filesystem',
  Devices: 'Devices',
  Shared: 'Shared',
  FSLVM: 'LVM',
  ConfigurationAttributes: 'Configuration attributes',
  RestrictedDirs: 'Restricted directories',
  SafeDirs: 'Safe directories',
  StorageUsageLimit: 'Storage usage limit (in MB)',
  TransferBandwidthLimit: 'Transfer bandwidth limit (B/s)',
  DoNotTryToUntarOrDecompress: 'Do not try to untar or decompress',
  LvmThin: 'Enable LVM thin',
  CheckDSCapacityBeforeCreatingImage:
    'Check available capacity of the Datastore before creating a new Image',
  HostBridgeList: 'Host bridge list',
  CephPoolToStoreImages: 'Ceph pool to store images',
  CephHost: 'Ceph host',
  CephUser: 'Ceph user',
  CephSecret: 'Ceph secret',
  CephUserConcept: 'The username to interact with the Ceph cluster',
  CephSecretConcept: 'A generated UUID for a LibVirt secret',
  ResticBackend: 'Restic backend',
  ResticBackendConcept:
    'Storage backend used by Restic. SFTP is used by default',
  ResticPassword: 'Restic password',
  ResticSFTPUser: 'Restic SFTP user',
  ResticSFTPServer: 'Restic SFTP server',
  ResticS3AccessKeyId: 'Restic S3 access key ID',
  ResticS3AccessKeyIdConcept: 'Access key ID used to authenticate with S3',
  ResticS3SecretAccessKey: 'Restic S3 secret access key',
  ResticS3SecretAccessKeyConcept:
    'Secret access key used to authenticate with S3',
  ResticS3Bucket: 'Restic S3 bucket',
  ResticS3BucketConcept: 'Bucket name only, without the endpoint URL',
  ResticS3Region: 'Restic S3 region',
  ResticS3RegionConcept: 'Defaults to us-east-1 when omitted',
  ResticS3Endpoint: 'Restic S3 endpoint',
  ResticS3EndpointConcept:
    'Defaults to s3.amazonaws.com and can include a URL scheme',
  ResticS3ForcePathStyle: 'Force path-style S3 access',
  ResticS3ForcePathStyleConcept:
    'Required by many non-AWS S3-compatible backends',
  ResticS3CACert: 'Restic S3 CA certificate path',
  ResticS3CACertConcept:
    'Path to a custom CA certificate available on the KVM hosts',
  ResticS3InsecureTLS: 'Disable S3 TLS certificate verification',
  ResticS3InsecureTLSConcept:
    'Disable TLS certificate verification for lab or debug environments only',
  ResticS3TotalMB: 'Restic S3 capacity (MB)',
  ResticS3TotalMBConcept:
    'Capacity used for monitoring. Defaults to 1048576 MB when omitted',
  Priority: 'Priority',
  BackupIOPriority: 'Backup I/O priority',
  BackupIOPriorityConcept:
    'Run restic operations under a given ionice priority using the best-effort I/O scheduler',
  BackupCPUPriority: 'Backup CPU priority',
  BackupCPUPriorityConcept:
    'Run restic operations with a given scheduler priority (nice)',
  BandwidthLimit: 'Bandwidth limit',
  BandwidthLimitConcept: 'limit download and upload to a maximum rate in KiB/s',
  NumberOfConcurrentConnections: 'Number of concurrent connections',
  NumberOfConcurrentConnectionsConcept:
    'Set the number of concurrent connections to the backup backend (default is 5)',
  MaximumReadIOPS: 'Maximum read IOPS',
  MaximumReadIOPSConcept:
    'Run backups in a systemd slice, limiting the max number of read IOPS',
  MaximumWriteIOPS: 'Maximum write IOPS',
  MaximumWriteIOPSConcept:
    'Run backups in a systemd slice, limiting the max number of write IOPS',
  CPUQuota: 'CPU quota',
  CPUQuotaConcept:
    'Run backups in a systemd slice with a given cpu quota (percentage). Use > 100 for using several CPUs',
  DatastoreQuotas: 'Datastore quotas',
  NetworkQuotas: 'Network quotas',
  ImageQuotas: 'Image quotas',
  VmQuotas: 'VM quotas',
  CompressionLevel: 'Compression level',
  CompressionLevelConcept:
    'Compress backups in the datastore, it needs a Restic repository with format version 2',
  RsyncHost: 'Rsync host',
  RsyncUser: 'Rsync user',
  NetappHost: 'NetApp host',
  NetappUser: 'NetApp user',
  NetappPass: 'NetApp password',
  NetappSVM: 'NetApp SVM',
  NetappAgg: 'NetApp aggregates',
  NetappIgroup: 'NetApp igroup',
  NetappTarget: 'NetApp target',
  NetappSuffix: 'NetApp suffix',
  NetappGrowThresh: 'NetApp grow threshold',
  NetappGrowRatio: 'NetApp grow ratio',
  NetappSnapshotReserve: 'NetApp snapshot reserve',
  VolumeGroupName: 'Volume group name',
  GlusterHost: 'Gluster host',
  LoadBalanceWeights: 'Load Balance Weights',
  GlusterHostConcept:
    'Host and port of one (and only one) Gluster server (host:port)',
  GlusterVolume: 'Gluster volume',
  GlusterVolumeConcept: 'Gluster volume to use for the datastore',
  RDBFormat: 'RDB format',
  CephConfigurationFilePath: 'Ceph configuration file path',
  CephConfigurationFilePathConcept:
    'Needed if using a non-default path for the ceph configuration file',
  CephKeyfile: 'Ceph keyfile',
  CephKeyfileConcept: 'File containing the secret key of user',

  CompatibleSystemDatastores: 'Compatible system datastores',
  CompatibleSystemDatastoresConcept:
    'Specifies which system datastores are compatible with this image datastore',
  StagingDirectoryForImageRegistration:
    'Staging directory for Image registration',
  AdapterTypeUsedByVirtualDisksVMs: 'Adapter type used by virtual disks VMs',
  TypeOfDiskToBeCreated: 'Type of disk to be created',
  ManagedObjectReferenceOfTheDatastore:
    'Managed Object Reference of the datastore',
  MaxNumberOSThreads: 'Max number of OS threads',
  MaxNumberOSThreadsConcept:
    'Sets GOMAXPROCS for restic to limit the OS threads that execute user-level Go code simultaneously.',
  Sparsify: 'Sparsify',
  SparsifyConcept:
    'Runs virt-sparsify on flatten backups to reduce backup size. It requires libguestfs package.',
  Arguments: 'Arguments',
  RsyncArgumentsConcept:
    'Command line arguments for rsync command (Default: -az)',
  TemporalDirectory: 'Temporal directory',
  TemporalDirectoryConcept:
    'Temporary Directory used for rebasing incremental images (Default: /var/tmp)',
  StandaloneQcow2Clone: 'Standalone qcow2 clone',
  StandaloneQcow2CloneConcept:
    'Clone qcow2 without a backing chain and no dependencies with Image datastore files',

  NfsAutoEnable: 'NFS auto',
  NfsAutoEnableConcept:
    'If turn on the automatic NFS mounting functionality is enabled.',
  NfsAutoHost: 'NFS server',
  NfsAutoHostConcept: 'Hostname or IP address of the NFS server.',
  NfsAutoPath: 'NFS share path',
  NfsAutoPathConcept: 'NFS share path.',
  NfsAutoOpts: 'NFS mount options',
  NfsAutoOptsConcept:
    'Comma separated options (fstab-like) used for mounting the NFS shares.',

  /* VDC */
  AllClustersAreIncludedInThisVDC: 'All clusters are included in this VDC',
  AllHostsAreIncludedInThisVDC: 'All hosts are included in this VDC',
  AllDatastoresAreIncludedInThisVDC: 'All datastores are included in this VDC',
  AllVNetworksAreIncludedInThisVDC:
    'All virtual networks are included in this VDC',

  /* VLAN Group */
  ANY: 'ANY',
  VLAN_ID: 'VLAN_ID',
  OUTER_VLAN_ID: 'OUTER_VLAN_ID',
  CVLAN: 'CVLAN',
  VLAN_TAGGED_ID: 'VLAN_TAGGED_ID',
  VNET: 'VNET',
  CLUSTER: 'CLUSTER',
  Scope: 'Scope',
  SCOPE: 'SCOPE',
  TARGET_ID: 'TARGET_ID',
  TargetId: 'Target ID',

  /* sections - templates & instances */
  Instances: 'Instances',
  VM: 'VM',
  VmDetails: 'VM Details',
  VMs: 'VMs',
  UsedVMs: 'Used VMs',
  VirtualMachines: 'Virtual Machines',
  VmsTab: 'Vms',
  VMsBackupJob: 'VMs in BackupJob',
  VMsBackupJobError: 'VMs in error',
  VMsBackupJobBackingUp: 'VMs Backing Up',
  VMsBackupJobOutdated: 'VMs Outdated',
  VMsBackupJobBackingUpState: 'Backing Up',
  VMsBackupJobOutdatedState: 'Outdated',
  VMsBackupJobOrder: 'VM List (ordered)',
  VirtualRouter: 'Virtual router',
  VirtualRouters: 'Virtual Routers',
  VMGroup: 'VM Group',
  VMGroups: 'VM Groups',
  NoVMGroup: 'No VM Group association',
  NoVMGroupDescription:
    'Associate this virtual machine with a VM Group and role.',
  NoVMGroupsAvailable: 'No VM Groups available',
  NoVMGroupsAvailableDescription:
    'Create a VM Group or request use permission before associating this virtual machine.',
  Templates: 'Templates',
  VMTemplate: 'VM Template',
  VMTemplates: 'VM Templates',
  VRTemplate: 'VR Template',
  VRTemplates: 'VR Templates',
  Selected: 'Selected',
  BulkActions: 'Bulk actions',
  DeleteSelected: 'Delete selected',
  Inspect: 'Inspect',
  PlatformResources: 'Platform Resources',
  PlatformResourcesTooltip:
    'Controls permissions for OpenNebula documents used by platform services, including OneFlow, OneForm, OneKS, OneLLM, and other document-based components. Applies to all document types, not to the infrastructure resources they manage.',
  Service: 'Service',
  ServiceData: 'Service Data',
  Services: 'Services',
  ServiceTemplate: 'Service Template',
  ServiceTemplates: 'Service Templates',
  StraightStrategyConcept:
    'Straight strategy will instantiate each role in order: parents role will be deployed before their children. None strategy will instantiate the roles regardless of their relationships.',
  VirtualRouterTemplate: 'Virtual Router Template',
  VirtualRouterTemplates: 'Virtual Router Templates',
  VirtualRouterNICStart: 'Add a NIC to Start Configuring',
  VirtualRouterNICStart1:
    'In a Virtual Router, a Network Interface Card (NIC) is crucial for managing network traffic efficiently. By adding a NIC, you unlock the ability to create virtual networks and route traffic between virtual machines, ensuring secure and efficient communication within your cloud environment.',
  VirtualRouterNICStart2:
    'Just add a NIC to your configuration, and you&apos;ll gain access to configure network settings for your virtual routers. This includes setting up IP addresses, Security Groups, and more, making your cloud environment more manageable and secure.',
  VirtualRouterNICConfigured: "Configured NIC's",
  VirtualRouterNICAdd: 'Add NIC',
  VirtualRouterNICOptional:
    'NICs are optional. You can attach them after creation.',
  VirtualRouterNICNetworkName: 'Network name',
  VirtualRouterNICNetworkConfiguration: 'Network configuration',
  VirtualRouterNICForceIpv4: 'Force IPv4',
  VirtualRouterNICFloatingIP: 'Floating IP',
  VirtualRouterNICForceIpv6: 'Force IPv6',
  VirtualRouterUserInputsShowMandatory: 'Show mandatory only',
  TotalVms: 'Total VMs',

  /* sections - flow */
  ApplicationsTemplates: 'Applications templates',
  ApplicationsInstances: 'Applications instances',
  Tier: 'Tier',
  Tiers: 'Tiers',
  OS: 'OS',
  FEATURES: 'Features',
  INPUT: 'Input',
  GRAPHICS: 'Graphics',
  RAW: 'Raw',
  CPU_MODEL: 'CPU Model',
  CONTEXT: 'Context',
  BACKUP_CONFIG: 'Backup Config',
  /* tabs */
  Drivers: 'Drivers',
  General: 'General',
  Extra: 'Extra',
  Information: 'Information',
  Placement: 'Placement',
  ServerPool: 'Server Pool',
  VLANRules: 'VLAN Rules',

  /* general schema */
  ID: 'ID',
  TemplateID: 'Template ID',
  Timestamp: 'Timestamp',
  Name: 'Name',
  State: 'State',
  Size: 'Size',
  SizeUnit: 'Unit size',
  SizeUnitTooltip: 'Choose unit of size',
  SizeOnUnits: 'Size on %s',
  Description: 'Description',
  RegistrationTime: 'Registration time',
  ModificationTime: 'Modification time',
  StartTime: 'Start time',
  Started: 'Started',
  Ended: 'Ended',
  NotStartedYet: 'Not started yet',
  OnGoing: 'On Going',
  StartedOnTime: 'Started on %s',
  Total: 'Total',
  Prolog: 'Prolog',
  EndTime: 'End time',
  Locked: 'Locked',
  Unlocked: 'Unlocked',
  Attribute: 'Attribute',
  Attributes: 'Attributes',
  Type: 'Type',
  Data: 'Data',
  Validate: 'Validate',
  Format: 'Format',
  Prefix: 'Prefix',
  More: 'More',
  UsedOfTotal: 'Used / Total',

  /* permissions */
  Permissions: 'Permissions',
  Use: 'Use',
  Manage: 'Manage',
  Admin: 'Admin',

  OwnerUseTitle: 'Owner - Use',
  OwnerManageTitle: 'Owner - Manage',
  OwnerAdminTitle: 'Owner - Admin',
  GroupUseTitle: 'Group - Use',
  GroupManageTitle: 'Group - Manage',
  GroupAdminTitle: 'Group - Admin',
  OtherUseTitle: 'Other - Use',
  OtherManageTitle: 'Other - Manage',
  OtherAdminTitle: 'Other - Admin',

  OwnerUseDesc:
    'View and use this resource without modifying it (e.g. instantiate a template, attach an image, use a network)',
  OwnerManageDesc:
    "Modify this resource (e.g. stop a VM, change an image's persistent flag, remove a network lease)",
  OwnerAdminDesc:
    'Perform privileged operations on this resource (e.g. change ownership or permissions). Typically reserved for administrators.',
  GroupUseDesc:
    'Members of your group can view and use this resource. Grant this to share resources within your group.',
  GroupManageDesc:
    'Members of your group can modify this resource. Grant this to users who need to manage your resources.',
  GroupAdminDesc:
    'Members of your group can perform privileged operations on this resource. Typically reserved for group administrators.',
  OtherUseDesc:
    'All users on the system can view and use this resource. Grant this to share resources publicly.',
  OtherManageDesc:
    'All users on the system can modify this resource. Use with caution.',
  OtherAdminDesc:
    'All users on the system can perform privileged operations on this resource. Not recommended in most setups.',

  /* ownership */
  Ownership: 'Ownership',
  Owner: 'Owner',
  Other: 'Other',
  Primary: 'Primary',
  Secondary: 'Secondary',

  /* instances schema */
  DeployID: 'Deploy ID',
  Deployment: 'Deployment',
  Monitoring: 'Monitoring',
  EdgeCluster: 'Edge Cluster',

  /* VM schema */
  /* VM schema - remote access */
  ConsoleAccess: 'Console access',
  Console: 'Console',
  Vnc: 'VNC',
  Ssh: 'SSH',
  Rdp: 'RDP',
  SshConnection: 'SSH connection',
  RdpConnection: 'RDP connection',
  Sdl: 'SDL',
  Spice: 'SPICE',
  CtrlAltDel: 'Ctrl-Alt-Del',
  Reconnect: 'Reconnect',
  FullScreen: 'Full screen',
  FullScreenInfo: 'Full screen information in datatables',
  RowStyle: 'DataTables Row Style',
  Screenshot: 'Screenshot',
  LastConnection: 'Last connection',
  PartOf: 'Part of',
  GuacamoleState: 'Guacamole State',
  FontSize: 'Font Size',
  FontName: 'Font Name',
  RdpLayout: 'RDP keyboard layout',
  RdpResizeMethod: 'RDP resize method',
  DisableAudio: 'Disable audio',
  EnableAudioInput: 'Enable audio input',
  EnableWallpaper: 'Render desktop wallpaper',
  EnableTheming: 'Render windows theming control',
  EnableFontSmoothing: 'Enable font smoothing',
  EnableFullWindowDrag: 'Enable full window drag',
  EnableDesktopComposition: 'Enable desktop composition',
  EnableMenuAnimations: 'Enable menu animations',
  DisableBitmapCaching: 'Disable bitmap caching',
  DisableOffscreenCaching: 'Disable offscreen caching',
  DisableGlyphCaching: 'Disable glyph caching',
  Timezone: 'Timezone',
  /* VM schema - info */
  VmName: 'VM name',
  VNName: 'Virtual Network Name',
  UserTemplate: 'User Template',
  Template: 'Template',
  SelectTemplate: 'Select template',
  WhereIsRunning:
    'VM %1$s is currently running on Host %2$s and Datastore %3$s',
  /* VM schema - capacity */
  Capacity: 'Capacity',
  ClusterCapacity: 'Cluster capacity',
  CostPerHour: '/Hour',
  PhysicalCpu: 'Physical CPU',
  CPUShares: 'CPU Shares',
  PhysicalCpuWithPercent: 'Physical CPU',
  VirtualCpu: 'Virtual CPU',
  VirtualCpuWithDecimal: 'Virtual CPU',
  VirtualCores: 'Virtual Cores',
  Cores: 'Cores',
  Sockets: 'Sockets',
  Memory: 'Memory',
  MemoryHost: 'Host Memory',
  MemoryWithUnit: 'Memory %s',
  MemoryUnit: 'Unit memory',
  Cost: 'Cost',
  CostEachMonth: '%s /month',
  CostCpu: 'Cost / CPU',
  CostCpuConcept: 'Cost of each CPU per hour',
  CostMemory: 'Cost / Memory',
  CostMemoryConcept: 'Cost of each memory MB per hour',
  CostDiskConcept: 'Cost of each disk GB per hour',
  /* VM schema - storage */
  Storage: 'Storage',
  Disk: 'Disk',
  Disks: 'Disks',
  BackupDisks: 'Backup disks',
  IncludeAllVmDisks: 'Backup all VM disks',
  IncludeAllVmDisksHint:
    'Includes all VM disk in the backup. Turn this off to choose specific disks',
  IncludeVolatileVmDisks: 'Include volatile VM disks',
  IncludeVolatileVmDisksHint: 'Includes volatile VM disks in the backup',
  SelectVmDisks: 'Choose disks to backup',
  DisksAttached: 'Disks attached',
  NoDisks: 'No disks',
  AttachedDisksWillAppearHere:
    'Attached disks will appear here. Please, click on Attach Disk to attach a disk.',
  ChooseDiskType: 'Choose disk type',
  UsedSystemDisks: 'Used Disks',
  Volatile: 'Volatile',
  VolatileDisk: 'Volatile disk',
  VolatileDiskConcept:
    'Create an empty disk with the selected size for this VM template.',
  ImageDiskConcept:
    'Attach a disk from an existing OpenNebula image stored in a datastore.',
  ImagePermissionWarning:
    'You do not have permission to view this image. Please ask your administrator to grant you permission to access this image.',
  Snapshot: 'Snapshot',
  Snapshots: 'Snapshots',
  SnapshotName: 'Snapshot name',
  SnapshotType: 'Snapshot type',
  SnapshotTypeUnavailableState:
    'This snapshot type is available only in these VM states: %s.',
  DiskActions: 'Disk actions',
  SnapshotActions: 'Snapshots actions',
  CreateSnapshot: 'Create snapshot',
  SnapshotNameGeneratedConcept: 'Generated if left blank',
  SingleDiskSnapshotCreateConcept:
    'Captures one disk only. Other disks and memory are not included.',
  QuiesceGuestFilesystems: 'Quiesce guest filesystems',
  VmSnapshotOf: 'VM snapshot of %s',
  DiskSnapshotOf: 'Disk snapshot of %s · %s',
  RestoreDiskSnapshotDescription:
    'Restoring returns %s to %s. Changes written to this disk since then are lost.',
  RestoreVmSnapshotDescription:
    'Restoring returns the VM’s disks and memory to %s. Changes since then are lost.',
  QuiesceAgentTry: 'QEMU Guest Agent (fallback to suspend)',
  QuiesceSuspend: 'Suspend VM',
  QuiesceGuestFilesystemsConcept:
    'Controls how the VM is temporarily quiesced during disk snapshot creation to improve data consistency. QEMU Guest Agent freezes guest filesystems, while Suspend temporarily pauses the VM.',
  DiskSnapshot: 'Disk snapshot',
  NoDiskSnapshots: 'No disk snapshots',
  DiskSnapshotsWillAppearHere:
    'Snapshots created for this disk will appear here.',
  SingleDisk: 'Single disk',
  SingleDiskSnapshotConcept:
    'Each snapshot covers one disk only. Snapshots of different disks are independent.',
  CreateForThisDisk: 'Create for this disk',
  ImageDisk: 'Image disk',
  DiskSize: 'Disk size',
  NewImageName: 'New Image name',
  NewImageNameConcept: 'Name for the new Image where the disk will be saved',
  /* VM schema - network */
  NIC: 'NIC',
  NICs: 'NICs',
  Alias: 'Alias',
  NICAlias: 'NIC Alias',
  CreateAlias: 'Create alias',
  AttachAlias: 'Attach alias',
  AsAnAlias: 'Attach as an alias',
  HasAlias: '%s contains %s alias',
  NetworkAuto: 'Network auto',
  NetworkValues: 'Network values',
  NetReq: 'Network Requirements',
  NetReqTooltip: 'Boolean expression that decides suitable vnets for this VM',
  NetRank: 'Network Rank',
  NetRankTooltip:
    'This field sets which attribute will be used to sort the suitable vnets for this VM',
  Dummy: 'Dummy',
  DummyNetworkConcept: 'Dummy network interface only visible to the guest.',
  VirtualNetworkConcept: 'Select a Virtual Network to attach the interface.',
  AutomaticNetworkMode: 'Automatic select virtual network',
  NetworkModeConcept:
    'The scheduler selects a Virtual Network based on rank and requirements.',
  SkipNetworkContextualization: 'Skip network contextualization',
  SkipNetworkContextualizationConcept:
    'A virtual router can be configured to route SDNAT traffic for this NIC IP address',
  OverrideNetworkValuesIPv4: 'Override Network Values IPv4',
  OverrideNetworkValuesIPv6: 'Override Network Values IPv6',
  OverrideNetworkInboundTrafficQos: 'Override Network Inbound Traffic QoS',
  OverrideNetworkOutboundTrafficQos: 'Override Network Outbound Traffic QoS',
  AttachSecurityGroup: 'Attach Security Group',
  DetachSecurityGroup: 'Detach Security Group',
  FromNic: 'From NIC',
  PortForwarding: 'Port forwarding',
  HostnamePortsForwardedToVmPorts: '%1$s ports %2$s forwarded to VM ports %3$s',
  VirtualNicHardwareMode: 'Virtual NIC hardware mode',
  Emulated: 'Emulated',
  PCIPassthroughAutomatic: 'PCI Passthrough - Automatic',
  PCIPassthroughManual: 'PCI Passthrough - Manual',
  Manual: 'Manual',

  // Device type labels
  SrIov: 'SR-IOV',
  PciPassthrough: 'PCI Passthrough',
  SrIovConcept: 'Shared virtual functions for near native performance.',
  PciPassthroughConcept: 'Physical device passthrough, VM gains full access.',
  EmulatedConcept: 'Includes QEMU hardware emulation.',
  SchedulingMode: 'Scheduling mode',
  DeviceType: 'Device Type',
  Automatic: 'Automatic',
  AutomaticConcept: 'OpenNebula scheduler picks the best available device',
  ManualConcept: 'You specify the exact PCI address to use',
  PciDevice: 'PCI Device',
  InterfaceName: 'Interface Name',
  AvailableFunctions: 'Available Functions',
  SrIovRole: 'SR-IOV role',
  PhysicalFunction: 'Physical function',
  PhysicalFunctionConcept:
    'The scheduler picks an available VF from the PF identified by interface name',
  EswitchMode: 'eSwitch mode',
  PciPhysicalFunctionConcept:
    'The scheduler allocates an available VF from this physical function on the scheduled host. This does not pin the VM to the host shown in the list. Availability reflects monitored VFs.',
  AvailableDevices: 'Available Devices',
  IfName: 'IFNAME',
  PciAutomaticSchedulingConcept:
    'The scheduler picks an available function matching the selected device type.',
  PciManualSchedulingConcept:
    'Pins this NIC to a specific function on a specific device. Select a full PCI address from the list.',

  AttachPci: 'Attach PCI device',
  AttachPciSuccess: 'PCI attached successfully - Virtual machine #%s',
  DetachPci: 'Detach PCI device',
  DetachPciSuccess: 'PCI detached successfully - Virtual machine #%s',
  PCISpecificDevice: 'Specific device',
  PCISpecificDeviceHelp:
    'Check if you want to specify a short address of a PCI device',
  ShortAddress: 'Short address',
  NicPciWarning:
    'PCI passthrough of network devices is configured per NIC, in the "Network" tab. Do not add network devices here.',
  PciAttachWarning:
    'PCI devices can only be attached or detached in the POWEROFF state.',
  /* VM schema - Pci */
  Pci: 'PCI',
  /* VM schema - snapshot */
  VmSnapshotNameConcept: 'The new snapshot name. It can be empty',
  VmSnapshotHint: `
    Snapshots in this tab refer to System Snapshots, which includes all disks and
    the memory state of the VM. For disk snapshots, see the Storage tab`,
  VmSnapshotCreateConcept:
    'A snapshot is a recovery point you can return to later.',
  VmSnapshotPanelTitle: 'VM — disks and memory',
  VmSnapshotPanelConcept:
    "A VM snapshot covers the VM's disks and memory together.",
  VmSnapshotMemoryConcept:
    "Captures the VM's disks and memory together. Capturing memory can briefly interrupt the VM, and the larger the memory the longer it takes.",
  VmSnapshotInProgress:
    'Snapshot in progress. Please, press refresh to update the status of the snapshot.',
  NoSnapshots: 'No snapshots',
  VmSnapshotsWillAppearHere:
    'System snapshots created for this virtual machine will appear here.',
  VmSnapshotNotAvailable: 'Taking snapshots is not available.',
  Details: 'Details',
  Relationships: 'Relationships',
  ActiveSnapshotIs: 'the Active snapshot is',
  RestoreUnavailable: 'Restore unavailable.',
  DiskSnapshotRestoreUnavailable:
    'The VM must be powered off to restore a disk snapshot. Power it off first, then restore.',
  SnapshotRestoreWarning:
    'Restoring returns the VM to this recovery point. Changes since then are lost.',
  DiskSnapshotRestoreWarning:
    'Restoring returns this disk to this recovery point. Changes written to this disk since then are lost.',
  SnapshotSelected: 'Selected',
  SnapshotRelationshipsConcept:
    'Selected is the snapshot you’re inspecting. Active is the point the disk currently follows. Choosing a snapshot here only shows its details; it doesn’t restore anything.',
  IfYouRestoreThisSnapshot: 'If you restore this snapshot',
  VmSnapshotReferLogs:
    'If none of the above worked, please refer to the VM monitoring logs.',
  /* VM schema - actions */
  EnforceCapacityChecks: 'Enforce capacity checks',
  EnforceCapacityChecksConcept: `
    If it is set to true, the host capacity will be checked.
    This will only affect oneadmin requests, regular users
    resize requests will always be enforced`,
  RecoverDescription: `
    Recovers a stuck VM that is waiting for a driver operation.
    The recovery may be done by failing, succeeding or retrying the
    current operation. YOU NEED TO MANUALLY CHECK THE VM STATUS ON THE HOST,
    to decide if the operation was successful or not, or if it can be retried`,
  Operation: 'Operation',
  OperationConceptFailure: 'Recover a VM by failing the pending action',
  OperationConceptSuccess: 'Recover a VM by succeeding the pending action',
  OperationConceptRetry: 'Recover a VM by retrying the last failed action',
  OperationConceptDelete: 'No recover action possible, delete the VM',
  OperationConceptRecreate:
    'No recover action possible, delete and recreate the VM',
  OperationConceptDeleteDb: `
  No recover action possible, delete the VM from the DB.
  It does not trigger any action on the hypervisor`,
  RecoverDescriptionVNet: `
    Recovers a stuck Virtual Network after an update operation that didn't
    finish successfully, since updating a Virtual Network implies updating
    the corresponding Virtual Machine NICs. The recovery may be done by failing,
    succeeding or retrying the current operation; or deleting the Virtual Network.
    You need to manually check the affected VMs and the network resources on the
    infrastructure to decide if the operation was successful or not, or if
    it can be retried.`,
  OperationConceptFailureVNet:
    'Recover a Virtual Network by failing the pending action',
  OperationConceptSuccessVNet:
    'Recover a Virtual Network by succeeding the pending action',
  OperationConceptRetryVNet:
    'Recover a Virtual Network by retrying the last failed action',
  OperationConceptDeleteVNet:
    'No recover action possible, delete the Virtual Network',
  /* VM schema - history */
  History: 'History',
  NoHistory: 'No history records',
  VmHistoryWillAppearHere: 'Virtual machine history records will appear here.',
  RequestId: 'Request ID',
  TimeWhenTheStateChanged: 'Time when the state changed',
  TotalTimeInThisState: 'Total time in this state',
  PrologTimeForThisState: 'Prolog time for this state',
  /* VM schema - history */
  SchedActions: 'Sched actions',

  /* VM Template schema */
  /* VM Template schema - general */
  Custom: 'Custom',
  CustomVariables: 'Custom Variables',
  CustomAttributes: 'Custom Attributes',
  Hypervisor: 'Hypervisor',
  Logo: 'Logo',
  MakePersistent: 'Make Persistent',
  MakeNewImagePersistent: 'Make the new images persistent',
  TemplateName: 'Template name',
  Virtualization: 'Virtualization',
  CustomInformation: 'Custom information',
  CustomVirtualization: 'Custom virtualization',
  VnTemplateNameHelper: `
    Defaults to 'template name-<vnid>' when empty.
    When creating several Virtual Network, the wildcard %%idx will be replaced with a number starting from 0`,
  VmTemplateNameHelper: `
    Defaults to 'template name-<vmid>' when empty except when Instantiate as persistent is selected and Number of instances is greater than 1. In that case, name is mandatory.
    When creating several VMs, the wildcard %i will be replaced with a number starting from 0`,
  VmVrTemplateNameHelper: `
    Defaults to 'template name-<vmid>' when empty.
    When creating several VMs, the wildcard %%i will be
    replaced with a number starting from 0`,
  NumberOfInstances: 'Number of instances',
  NumberOfVms: 'Number of VMs',
  MakeTemplateAvailableForVROnly:
    'Make this template available for Virtual Router machines only',
  VmOnHoldState: 'Start VM on hold state',
  VmOnHoldStateConcept: `
    Sets the new VM to hold state, instead of pending.
    The scheduler will not deploy VMs in this state.
    It can be released later, or deployed manually`,
  InstantiateAsPersistent: 'Instantiate as persistent',
  InstantiateAsPersistentConcept: `
    Creates a private persistent copy of the template
    plus any image defined in DISK, and instantiates that copy`,
  /* VM schema - ownership */
  InstantiateAsUser: 'Instantiate as different User',
  InstantiateAsGroup: 'Instantiate as different Group',
  /* VM Template schema - storage */
  StorageOptions: 'Storage Options',
  DeployMode: 'Deploy Mode',
  DeployModeConcept: 'Set an alternative mode to deploy VM disks to the hosts',
  /* VM Template schema - network */
  NetworkDefaults: 'Network Defaults',
  NetworkDefaultsConcept: `
    Values that will be copied to each new NIC.
    Final users may not be aware of this`,
  NoNics: 'No NICs',
  NoNicsAdded: 'No NICs added',
  AttachedNicsWillAppearHere:
    'Attached NICs will appear here. Please, click on Attach NIC to attach a NIC.',
  NoAliases: 'No aliases',
  AttachedAliasesWillAppearHere:
    'Attached aliases will appear here. Please, click on Create alias to attach an alias.',
  NoPciDevices: 'No PCI devices',
  AttachedPciDevicesWillAppearHere:
    'Attached PCI devices will appear here. Please, click on Attach PCI device to attach a PCI device.',
  NoScheduleActions: 'No schedule actions',
  ScheduleActionsWillAppearHere:
    'Schedule actions will appear here. Please, click on Add action to create one.',
  DefaultNicModel: 'Default hardware model to emulate for all NICs',
  DefaultNicFilter: 'Default network filtering rule for all NICs',
  Ipv4Static: 'Static (Based on context)',
  Ipv4Dhcp: 'DHCP (DHCPv4)',
  Ipv4Skip: 'Skip (Do not configure IPv4)',
  Ipv6Static: 'Static (Based on context)',
  Ipv6Auto: 'Auto (SLAAC)',
  Ipv6Dhcp: 'DHCP (SLAAC and DHCPv6)',
  Ipv6Disable: 'Disable (Do not use IPv6)',
  Ipv6Skip: 'Skip (Do not configure IPv6)',
  /* VM Template schema - capacity */
  MaxMemory: 'Max memory',
  MaxMemoryConcept: `
    This value sets the maximum value of the MEMORY allowed to be modified
    after instantiation, through the Capacity Resize options of instantiated VMs`,
  MemoryModification: 'Memory modification',
  AllowUsersToModifyMemory:
    "Allow users to modify this template's default memory on instantiate",
  MemoryConcept: 'Amount of RAM required for the VM',
  MemoryConceptUnit: 'Choose unit of memory',
  MemoryConceptUserInput: '(This value is represented in MB)',
  CpuConcept: `
    Defines the relative share of CPU time assigned to this VM.
    A higher value gives the VM more processing power compared to others on the same host.
    The value will be multiplied by 100 as libvirt CPU shares, and the resulting value will be deducted from the Allocated CPU of the assigned host during the deployment phase.
    `,
  MaxVirtualCpu: 'Max Virtual CPU',
  MaxVirtualCpuConcept: `
    This value sets the maximum value of the VCPU allowed to be modified
    after instantiation, through the Capacity Resize options of instantiated VMs`,
  CpuModification: 'CPU modification',
  AllowUsersToModifyCpu:
    "Allow users to modify this template's default CPU on instantiate",
  VirtualCpuConcept: `
    Number of virtual cpus. This value is optional, the default
    hypervisor behavior is used, usually one virtual CPU`,
  VirtualCpuModification: 'Virtual CPU modification',
  AllowUsersToModifyVirtualCpu:
    "Allow users to modify this template's default Virtual CPU on instantiate",
  RestrictedUserInputModification:
    "This input cannot be changed because it's restricted.",
  EnableHotResize: 'Enable hot resize',
  Hotplug: 'Hotplug',
  Ballooning: 'Ballooning',
  MemoryResizeMode: 'Memory resize mode',
  MemorySlots: 'Memory slots',
  /* VM Template schema - VM Group */
  UpdateVmGroup: 'Update VM Group',
  CreateVmGroup: 'Create VM group',
  HostAffined: 'Host Affined',
  HostAntiAffined: 'Host Anti-Affined',
  Affined: 'Affined',
  AntiAffined: 'Anti-Affined',
  Policy: 'Policy',
  Policies: 'Policies',
  Automation: 'Automation',
  MigrationThreshold: 'Total migrations',
  VmAffinity: 'VM Affinity',
  RolesAffinity: 'Roles Affinity',
  RoleElasticity: 'Role Elasticity',
  ElasticityPolicy: 'Elasticity Policy',
  ElasticityPolicies: 'Elasticity Policies',
  ScheduledPolicy: 'Scheduled Policy',
  ScheduledPolicies: 'Scheduled Policies',
  AddPolicy: 'Add Policy',
  AssociateToVMGroup: 'Associate VM to a VM Group',
  /* VM Template schema - placement */
  HostRequirements: 'Host Requirements',
  DatastoreRequirements: 'Datastore Requirements',
  HostReqExpression: 'Host requirements expression',
  HostReqExpressionConcept: `
    Boolean expression that rules out provisioning hosts
    from list of machines suitable to run this VM`,
  HostPolicyExpression: 'Host policy expression',
  HostPolicyExpressionConcept: `
    This field sets which attribute will be used
    to sort the suitable hosts for this VM`,
  DatastoreReqExpression: 'Datastore requirements expression',
  DatastoreReqExpressionConcept: `
    Boolean expression that rules out entries from
    the pool of datastores suitable to run this VM`,
  DatastorePolicyExpression: 'Datastore policy expression',
  DatastorePolicyExpressionConcept: `
    This field sets which attribute will be used to
    sort the suitable datastores for this VM`,
  Stripping: 'Stripping',
  LoadAware: 'Load-aware',
  Loaded: 'Loaded',
  Loading: 'Loading',
  LoadingZones: 'Loading zones...',
  Packing: 'Packing',
  /* VM Template schema - Backup */
  BackupVolatileDisksQuestion: 'Backup volatile disks?',
  BackupVolatile: 'Backup volatile',
  BackupConfigVM: 'Backup config',
  FSFreeze: 'FS Freeze',
  Execution: 'Execution',
  Exec: 'Exec',
  CheckStatus: 'Check status',
  CommandFinishedWithoutOutput: 'Command finished without output.',
  CommandWasCancelled: 'Command was cancelled.',
  CommandStillRunning: 'Command is still running',
  CommandStillRunningDescription:
    'This command may take several minutes. You can safely leave this page and check the result later by pressing Check status.',
  ExecutionStartedTime: 'Started %s',
  LastChecked: 'Last checked: %s',
  NoOutput: 'No output',
  ReRun: 'Re-run',
  ReturnCode: 'exit %s',
  Run: 'Run',
  ExecuteCommandInVM: 'Execute command in VM',
  GuestContextualization: 'requires guest contextualization',
  EnterCommand: `cat << "EOT" > /etc/yum.repos.d/opennebula.repo
[opennebula]
name=OpenNebula Community Edition
baseurl=https://downloads.opennebula.io/repo/7.2/RedHat/$releasever/$basearch
enabled=1
gpgkey=https://downloads.opennebula.io/repo/repo2.key...`,
  JustNow: 'just now',
  CommandExecutionStarted: 'Command execution started for VM %s',
  CommandExecutionCancellationRequested:
    'Command execution cancellation requested for VM %s',
  HowManyBackupsQuestion: 'How many backups do you want to keep?',
  QEMUAgent: 'QEMU Agent',
  Sequence: 'Sequence',
  Sequential: 'Sequential',
  Parallel: 'Parallel',
  FSFreezeConcept: `
    How the FS is freeze for running VMs. When
    possible backups are crash consistent`,
  /* VM Template schema - OS & CPU */
  /* VM Template schema - OS & CPU - boot */
  Boot: 'Boot',
  OSAndCpu: 'OS & CPU',
  OSBooting: 'OS Booting',
  BootOrder: 'Boot order',
  BootOrderConcept: 'Select the devices to boot from, and their order',
  Architecture: 'Architecture',
  CpuArchitecture: 'CPU Architecture',
  BusForSdDisks: 'Bus for SD disks',
  MachineType: 'Machine type',
  Root: 'Root',
  RootDevice: 'Root device',
  KernelBootParameters: 'Kernel boot parameters',
  PathBootloader: 'Path to the bootloader executable',
  UniqueIdOfTheVm: 'Unique ID of the VM',
  UniqueIdOfTheVmConcept: `
    It's referenced as machine ID inside the VM.
    Could be used to force ID for licensing purposes`,
  TPM: 'TPM',
  TPMConcept:
    'This attribute can be used to add a vTPM to the KVM machine. When doing so, every VM instance will also spawn a companion TPM emulator process (swtpm) in charge of emulating a physical TPM device for its VM.',
  Firmware: 'Firmware',
  FirmwareFormat: 'Firmware format',
  FirmwareFormatConcept:
    'This attribute can be used to define the format of the UEFI NVRAM image. The NVRAM file will be automatically converted to the specified format if the source file differs.',
  FirmwareConcept:
    'This attribute allows to define the type of firmware used to boot the VM',
  FirmwareSecure: 'Firmware secure',
  CpuModel: 'CPU Model',
  CpuFeature: 'CPU Features',
  CpuFeaturesDisabled: 'CPU Features Disabled',
  CustomPath: 'Custom path',
  /* VM Template schema - OS & CPU - kernel */
  Kernel: 'Kernel',
  KernelExpression: 'Kernel expression',
  KernelPath: 'Path to the OS kernel to boot the image',
  /* VM Template schema - OS & CPU - ramdisk */
  Ramdisk: 'Ramdisk',
  RamdiskExpression: 'Ramdisk expression',
  RamdiskPath: 'Path to the initrd image',
  /* VM Template schema - OS & CPU - features */
  Features: 'Features',
  Acpi: 'ACPI',
  AcpiConcept:
    'Add support in the VM for Advanced Configuration and Power Interface (ACPI)',
  Pae: 'PAE',
  PaeConcept: 'Add support in the VM for Physical Address Extension (PAE)',
  Apic: 'APIC',
  ApicConcept: 'Enables the advanced programmable IRQ management',
  Hyperv: 'Hyper-v',
  HypervConcept: 'Add support in the VM for hyper-v features (HYPERV)',
  Localtime: 'Localtime',
  LocaltimeConcept:
    'The guest clock will be synchronized to the hosts configured timezone when booted',
  GuestAgent: 'QEMU Guest Agent',
  GuestAgentConcept: `Enables the QEMU Guest Agent communication.
    This does not start the Guest Agent inside the VM`,
  VirtioQueues: 'Virtio-scsi Queues',
  VirtioQueuesConcept: `Number of vCPU queues to use in the virtio-scsi controller.
    Leave blank to use the default value`,
  VirtioBlkQueues: 'Virtio-blk Queues',
  VirtioBlkQueuesConcept: `Number of vCPU queues to use in the virtio-blk controller.
    Leave blank to use the default value`,
  IoThreads: 'Iothreads',
  IoThreadsConcept: `
    Number of iothreads for virtio disks.
    By default threads will be assign to disk by round robin algorithm.
    Disk thread id can be forced by disk IOTHREAD attribute`,
  Gic: 'GIC',
  Ras: 'RAS',
  PciHole64: 'PCIHole64',
  PciHole64Concept:
    'defines MMIO space for GPU support, GB200 needs aprox 4T (4294967296 KiB)',
  MigrateAutoConvergeInitial: 'Migrate auto converge initial ',
  MigrateAutoConvergeIncrement: 'Migrate auto converge increment',
  MigrateCompressed: 'Migrate Compressed',
  /* VM Template schema - OS & CPU - raw */
  Raw: 'Raw',
  RawData: 'Raw data',
  RawDataConcept:
    'Raw data is used to pass VM information directly to the underlying hypervisor. Anything placed in the data attribute gets passed straight to the hypervisor. Do not add escape characters.',
  RawValidateConcept: `
    Enable or disable validation of the RAW data against the libvirt schema`,
  /* VM Template schema - OS & CPU - confidential computing */
  ConfidentialComputing: 'Confidential Computing',
  ConfidentialComputingType: 'Type',
  ConfidentialComputingSEV: 'SEV',
  PolicyDebugDisallowed: 'Policy Debug Disallowed',
  PolicyDebugDisallowedConcept:
    'Debugging the guest is forbidden. This bit is mandatory in SEV.',
  PolicyKeySharingDisallowed: 'Policy Key Sharing Disallowed',
  PolicyKeySharingDisallowedConcept:
    'The guest may not be transmitted to another platform.',
  PolicySevEsRequired: 'Policy SEV-ES Required',
  PolicySevEsRequiredConcept:
    'The guest requires SEV-ES (Encrypted State). SEV-ES provides additional protection of the guest register state.',
  PolicyMigrationDisallowed: 'Policy Migration Disallowed',
  PolicyMigrationDisallowedConcept:
    'The guest may not be migrated to another machine, neither plain migration nor migration with SEV-ES.',
  PolicyDomainOnlyMigration: 'Policy Domain Only Migration',
  PolicyDomainOnlyMigrationConcept:
    'The guest may be migrated within the same domain only.',
  PolicySevCapableOnlyMigration: 'Policy SEV Capable Only Migration',
  PolicySevCapableOnlyMigrationConcept:
    'The guest may only be migrated to a SEV capable platform.',
  ConfidentialComputingMemory: 'Memory',
  ConfidentialComputingMemoryConcept:
    'SEV requires extra memory for VM allocation. Libvirt recommends setting this memory to about 256M.',
  /* VM Template schema - context */
  Context: 'Context',
  NoContextInVm: 'Virtual Machine does not have context, cannot add a new one.',
  OptimizationPlanConfiguration: 'OneDRS Configuration',
  SshPublicKey: 'SSH public key',
  AddUserSshPublicKey: 'Add user SSH public key',
  AddNetwork: 'Add Network',
  AddUserInput: 'Add User input',
  AddScheduleAction: 'Add Schedule action',
  AddNetworkContextualization: 'Add Network contextualization',
  AddNetworkContextualizationConcept: `
    Add network contextualization parameters. For each NIC defined in
    the NETWORK section, ETH$i_IP, ETH$i_NETWORK... parameters will be
    included in the CONTEXT section and will be available in the Virtual Machine`,
  AddOneGateToken: 'Add OneGate token',
  AddOneGateTokenConcept: `
    Add a file (token.txt) to the context containing the token to push
    custom metrics to the Virtual Machine through OneGate`,
  ReportReadyToOneGate: 'Report Ready to OneGate',
  ReportReadyToOneGateConcept: 'Sends READY=YES to OneGate, useful for OneFlow',
  StartScript: 'Start script',
  StartScriptConcept: `
  Text of the script executed when the machine starts up. It can contain
  shebang in case it is not shell script`,
  EncodeScriptInBase64: 'Encode script in Base64',
  ContextFiles: 'Files Datastores',
  ContextFilesConcept:
    'List of file images to include in context device. Please, search a file image to include in context device.',
  InitScripts: 'Init scripts',
  InitScriptsConcept:
    'The contextualization package executes an init.sh file if it exists. If more than one script file is added, this list contains the scripts to run and their order. Please, add the name of a script and press ENTER.',
  ContextCustomVariables: 'Context Custom Variables',
  ContextCustomVariablesConcept:
    'Context information will be send to the VM at boot time',
  ContextCustomVarErrorExists: 'Context Custom Variable already exists',
  /* VM Template schema - Input/Output */
  InputOrOutput: 'Input / Output',
  Input: 'Input',
  Inputs: 'Inputs',
  Profile: 'Profile',
  OsProfile: 'Operating System Profile',
  FilterShortAddress: 'Short address',
  FilterShortAddressConcept:
    'Select PCI devices to filter by their short addresses.',
  FilterPCIDevices: 'Filter PCI Devices',
  vGPUProfile: 'vGPU Profile',
  vGPUConcept:
    'NVIDIA vGPU profiles assign custom amounts of dedicated graphics memory to each virtual machine.',
  FilterExpression: 'Filter Expression',
  PciConfigUpdated: 'PCI configuration updated #%s',
  InvalidFilterExpression:
    'Each expression must be in "vendor:device:class" format using 4-digit hex or "*"',
  FilterExpressionConcept:
    'Format is vendor:device:class with "*" as wild card. Example "10de:*,386e:0edc"',
  DeviceName: 'Device name',
  Device: 'Device',
  DeviceTooltip:
    'Select one device of the Device name list to complete this field please.',
  Vendor: 'Vendor',
  VendorName: 'Vendor Name',
  VendorTooltip:
    'Select one vendor of the Device name list to complete this field please.',
  Class: 'Class',
  ClassName: 'Class Name',
  ClassTooltip:
    'Select one class of the Device name list to complete this field please.',
  Video: 'Video',
  VideoType: 'Video device type',
  VideoTypeConcept:
    'Select the driver for the virtual video device, auto will be generated by OpenNebula.',
  IOMMU: 'Enable IOMMU',
  IOMMUConcept:
    'Enable the use of emulated Input/Output Memory Management Unit by the device',
  ATS: 'Enable ATS',
  ATSConcept: 'Enable Address Translation Service support',
  VRAM: 'VRAM (KB)',
  VRAMConcept:
    'Define the amount of VRAM to assign to the video device in KB. Must be greater than or equal to 1024',
  ResolutionConcept: 'Set the default resolution for the video device',
  ResolutionWidth: 'Resolution width',
  ResolutionWidthConcept:
    'Set the default width resolution for the video device',
  ResolutionHeight: 'Resolution height',
  ResolutionHeightConcept:
    'Set the default heigth resolution for the video device',
  /* VM Template schema - Input/Output - graphics */
  Graphics: 'Graphics',
  GraphicsTypeChangeRestartMessage:
    'To apply the changes, you need to power off and then resume.',
  ListenOnIp: 'Listen on IP',
  ServerPort: 'Server port',
  ServerPortConcept: 'Port for the VNC/SPICE server',
  Keymap: 'Keymap',
  GenerateRandomPassword: 'Generate random password',
  Command: 'Command',
  SSHCommand: 'SSH Command',
  Bus: 'BUS',
  ConnectionAttributes: '%s connection attributes',
  /* VM Template schema - Input/Output - graphics - Remote Connections Keymaps */
  Arabic: 'Arabic',
  Croatian: 'Croatian',
  Czech: 'Czech',
  Chinese: 'Chinese (China)',
  Danish: 'Danish',
  Dutch: 'Dutch',
  English: 'English',
  EnglishGB: 'English (United Kingdom)',
  EnglishUS: 'English (United States)',
  Estonian: 'Estonian',
  Faroese: 'Faroese',
  Finnish: 'Finnish',
  French: 'French',
  FrenchBe: 'French (Belgium)',
  FrenchCa: 'French (Canada)',
  FrenchBEPO: 'French (BEPO)',
  FrenchSw: 'French (Switzerland)',
  German: 'German',
  GermanSw: 'German (Switzerland)',
  Hungarian: 'Hungarian',
  Icelandic: 'Icelandic',
  Italian: 'Italian',
  Japanese: 'Japanese',
  Latvian: 'Latvian',
  Lithuanian: 'Lithuanian',
  Macedonian: 'Macedonian',
  Norwegian: 'Norwegian',
  Polish: 'Polish',
  Portuguese: 'Portuguese',
  PortugueseBr: 'Portuguese (Brazil)',
  Russian: 'Russian',
  Slavak: 'Slavak',
  Slovenian: 'Slovenian',
  Spanish: 'Spanish',
  SpanishEs: 'Spanish (Spain)',
  SpanishLatam: 'Spanish (Latin American)',
  SpanishCatalan: 'Spanish (Catalan)',
  Swedish: 'Swedish',
  Thai: 'Thai',
  Turkish: 'Turkish',
  /* VM graphs */
  Forecast: 'Forecast',
  ForecastFar: 'Forecast (Far)',
  Predictive: 'Predictive',
  DiskReadBytes: 'Disk read bytes',
  DiskWriteBytes: 'Disk write bytes',
  DiskReadIOPS: 'Disk read IOPS',
  DiskWriteIOPS: 'Disk write IOPS',
  NetRX: 'Net RX',
  NetTX: 'Net TX',
  NetDownloadSpeed: 'Net download speed',
  NetUploadSpeed: 'Net upload speed',
  Graphs: 'Graphs',
  /* VM Template schema - Input/Output - graphics - Remote connections */
  DisplayUpdate: 'Display update',
  /* VM Template schema - NUMA */
  NumaNode: 'NUMA Node',
  NumaTopology: 'NUMA Topology',
  NumaTopologyConcept:
    'These settings will help you to fine tune the performance of VMs',
  PinPolicy: 'Pin Policy',
  NodeAffinity: 'Numa Affinity',
  NodeAffinityConcept: 'Number of NUMA nodes (node affinity)',
  NumaNodeItem: 'Node #%s',
  NumaNodeTitle: 'Cores & CPUS',
  PinPolicyConcept: 'Virtual CPU pinning preference: %s',
  NumaSocketsConcept: 'Number of sockets or NUMA nodes',
  NumaCoresConcept: 'Number of cores per node',
  NumaNodeMemory: 'Memory',
  NumaCore: 'Core %s',
  NumaNodeCPUItem: 'CPU #%s',
  HostConfigUpdated: 'PCI configuration updated',
  Threads: 'Threads',
  ThreadsConcept: 'Number of threads per core',
  HugepageNode: 'Hugepage',
  HugepageNodeFree: 'Free',
  HugepageNodePages: 'Pages',
  HugepageNodeSize: 'Size',
  HugepageNodeUsage: 'Usage',
  HugepagesSize: 'Hugepages size',
  HugepagesSizeConcept:
    'Size of hugepages (MB). If not defined no hugepages will be used',
  MemoryAccess: 'Memory Access',
  MemoryAccessConcept: 'Control if the memory is to be mapped: %s',
  VirtualCpuSelected: 'Virtual Cpu selected',
  VirtualCpuSelectedConcept: `
    Number of virtual CPUs. This value is optional, the default
    hypervisor behavior is used, usually one virtual CPU`,
  /* VM Template schema - actions */
  DeleteAllImagesConcept:
    'Enable to delete the template plus any image defined in DISK',
  CopyOf: 'Copy of ',
  PrefixMultipleConcept:
    'Several templates are selected, please choose prefix to name the new copies',
  PrefixSecGroupsMultipleConcept:
    'Several security groups are selected, please choose a prefix to name the new copies Prefix',
  NewTemplateNameConcept: 'New Image name',
  SearchSecurityGroups: 'Search Security Groups',
  SearchTemplates: 'Search templates',
  CloneWithImages: 'Clone with images',
  CloneRecursive: 'Clone recursively',
  CloneRecursiveConcept:
    'Clones all associated VM templates and images as well',

  CloneWithImagesConcept: `
    You can also clone any Image referenced inside this Template.
    They will be cloned to a new Image, and made persistent`,
  ShareVmTemplateDescription: `
    The VM Template(s), along with any image referenced by it, will
    be shared with the group's users. Permission changed: GROUP USE`,
  UnshareVmTemplateDescription: `
    The VM Template(s), along with any image referenced by it, will
    be unshared with the group's users. Permission changed: GROUP USE`,

  /* Service Template schema */
  WaitVmsReport:
    'Consider VMs as running only when they report READY status via OneGate',
  ServiceAutoDelete: 'Automatic deletion of service when all VMs terminated',
  /* Service Template schema - general */
  ServiceName: 'Service Name',
  Strategy: 'Strategy',
  ShutdownAction: 'Shutdown action',
  ReadyStatusGate: 'Ready status gate',
  AutomaticDeletion: 'Automatic deletion',
  Role: 'Role',
  Roles: 'Roles',
  Card: 'Card',
  Cardinality: 'Cardinality',
  FullPath: 'Full path',
  AddNewLabel: 'New label',
  AddedNewLabel: 'Added new label',
  RemovedLabel: 'Removed label',
  AppliedLabels: 'Applied labels',
  FailedApplyLabel: 'Could not apply label',
  Parent: 'Parent',
  Parents: 'Parents',
  ParentRoles: 'Parent roles',
  NewLabelName: 'New label name',
  NestLabelUnder: 'Nest label under',
  AddNewRootLabelConcept: 'Adding new root label',
  AddChartes: 'Add Charters Values Configuration',
  RecoverDelete: 'Recover and Delete',
  /* Service Template schema - extra */
  Existing: 'Existing',
  Straight: 'Straight',
  /* Service Template - roles */
  RoleDefinition: 'Role Definition',
  RoleDetails: 'Role Details',
  RoleName: 'Role Name',
  RolesMinVms: 'Min VMs',
  RolesMaxVms: 'Max VMs',
  Cooldown: 'Cooldown',
  Adjust: 'Adjust',
  Expression: 'Expression',
  Period: 'Period',
  Percentage: 'Percentage',
  Recurrence: 'Recurrence',
  TimeFormat: 'Time Format',
  TimeExpression: 'Time Expression',
  VMShutdownAction: 'VM Shutdown action',
  Scale: 'Scale',
  Scaling: 'Scaling',
  RoleEnterName: 'Enter a name for this role',
  RoleSelectNetwork: 'Select a network for this role',
  RoleMinElasticity: 'Minimum number of VMs for elasticity adjustments.',
  RoleMaxElasticity: 'Maximum number of VMs for elasticity adjustments.',
  Duration: 'Duration',
  RoleDurationScale:
    'Duration after a scale operation in seconds. If it is not set, the default set in oneflow-server.conf will be used.',
  RoleAdjustmentType: 'Adjustment type',
  RoleAdjustmentTypePositiveNegative: 'Positive or negative adjustment',
  VMGroupConfiguration: 'VM Group Configuration',
  RoleDefineRoles: 'Define roles and placement constraints.',
  RoleOptimize: 'Optimize performance and fault tolerance.',
  Optimize: 'Optimize',
  OptimizationPlanGenerated: 'Optimization plan generated',
  RoleManageApps: 'Manage multi-VM applications efficiently.',
  /* Service Template - configuration */
  RoleConfiguration: 'Role Configuration',
  /* Service Template - schedule actions */
  ServiceSheduleActionCreated: 'Shedule action added to service',

  /* VMGroups - Role definition */
  NewRole: 'New Role',
  VMAffinity: 'VM-VM Affinity',
  HostAffinity: 'Host Affinity',
  AddRoleAffinity: 'Add a role name to assign Host-VM affinity',
  AffinedHosts: 'Affined Hosts',
  NoAffinedHosts:
    'No affined hosts. Assign a set of hosts where the VMs of this rolecan be allocated.',
  NoAffinedHostsConcept:
    'Affined hosts are VMs grouped together on a set of hosts to better modularize deployments and increase performance.',
  AntiAffinedHosts: 'Anti-Affined Hosts',
  NoAntiAffinedHosts:
    'No anti-affined hosts. Assign a set of hosts where the VMs of this role can&apos;t be allocated.',
  NoAntiAffinedHostsConcept:
    'Anti-affined hosts are VMs separated across different hosts to ensure redundancy and fault-tolerance.',
  AffinedRoles: 'Affined Roles',
  AntiAffinedRoles: 'Anti-Affined Roles',

  /* VMGroups - Role affinity */
  AddGroup: 'Add Group',
  AffinedGroups: 'Affined Groups',
  AffinedGroupsDescription:
    'Affined groups improve performance and communication by placing related VM roles together on the same host. Ideal for roles that require high interactivity and shared resources.',
  AffinedGroupsPotentialCase1: 'Database clusters requiring shared storage.',
  AffinedGroupsPotentialCase2:
    'High-performance computing with intensive data exchange.',
  AffinedGroupsPotentialCase3:
    'Real-time processing applications demanding low-latency communication.',
  AntiAffinedGroups: 'Anti-Affined Groups',
  AntiAffinedGroupsDescription:
    'Anti-Affined groups enhance reliability and fault tolerance by distributing VM roles across different hosts. Suitable for roles that need isolation to prevent resource contention and single points of failure.',
  AntiAffinedGroupsPotentialCase1: 'Operational VMs separated from backup VMs.',
  AntiAffinedGroupsPotentialCase2:
    'Diverse application servers to prevent simultaneous failures.',
  AntiAffinedGroupsPotentialCase3:
    'Resource-heavy VMs spread out to avoid performance bottlenecks.',
  PotentialUseCases: 'Potential Use Cases',

  /* Virtual Network schema - network */
  Driver: 'Driver',
  IP: 'IP',
  IPv4Concept: 'First IP in the range in dot notation',
  IPv6Concept: 'First IP6 (full 128 bits) in the range',
  MAC: 'MAC',
  MACConcept: `
    First MAC, if not provided it will be generated
    using the IP and the MAC_PREFIX in oned.conf`,
  NetworkAddress: 'Network address',
  NetworkMask: 'Network mask',
  Gateway: 'Gateway',
  Gateway6: 'IPv6 Gateway',
  GatewayConcept: 'Default gateway for the network',
  Gateway6Concept: 'IPv6 router for this network',
  SearchDomainForDNSResolution: 'Search domains for DNS resolution',
  NetworkMethod: 'Network method',
  NetworkMethod4Concept: 'Sets IPv4 guest conf. method for NIC in this network',
  NetworkMethod6Concept: 'Sets IPv6 guest conf. method for NIC in this network',
  DNS: 'DNS',
  DNSConcept: 'DNS servers, a space separated list of servers',
  AverageBandwidth: 'Average bandwidth',
  PeakBandwidth: 'Peak bandwidth',
  PeakBurst: 'Peak burst',
  InboundAverageBandwidthConcept:
    'Average bitrate for the interface in kilobytes/second for inbound traffic',
  InboundPeakBandwidthConcept:
    'Maximum bitrate for the interface in kilobytes/second for inbound traffic',
  OutboundAverageBandwidthConcept:
    'Average bitrate for the interface in kilobytes/second for outbound traffic',
  OutboundPeakBandwidthConcept:
    'Maximum bitrate for the interface in kilobytes/second for outbound traffic',
  PeakBurstConcept: 'Data that can be transmitted at peak speed in kilobytes',
  Hardware: 'Hardware',
  HardwareModelToEmulate: 'Hardware model to emulate',
  TransmissionQueue: 'Transmission queue',
  OnlySupportedForVirtioDriver: 'Only supported for virtio driver',
  AutoVirtioQueues:
    'Set Transmission Queues automatically based on the number of vCPUs',
  GuestOptions: 'Guest options',
  GuestMTU: 'MTU of the Guest interfaces',
  GuestMTUConcept: 'Sets the MTU for the NICs in this network',
  Routes: 'Routes',
  RoutesConcept:
    'Please, add a route with format <dst_network2> via <gateway1> (for instance, 1.2.3.4/24 via 2.3.4.5) and press ENTER',
  NetMethod: 'Method',
  NetMethod6: 'IPv6 Method',
  UsedLeases: 'Used leases',
  TotalLeases: 'Total leases',
  TotalClusters: 'Total clusters',
  Step: 'Step',
  Completed: 'Completed',
  InProgress: 'In progress',
  Reviewing: 'Reviewing',
  HasErrors: 'Has errors',
  RecoverNetworkDescription: `
    Recovers a Virtual Network in ERROR state or waiting for a driver operation to complete.
    The recovery may be done by failing, succeeding or retrying the current operation.
    YOU NEED TO MANUALLY CHECK THE VN STATUS, to decide if the operation was successful or not, or if it can be retried.

    States for success/failure recovers: LOCK_CREATE, LOCK_DELETE state.
    States for a retry recover: LOCK_CREATE, LOCK_DELETE state.
    States for delete: Any but READY.`,
  ReservationParent: 'Reservation parent',
  ReservedFromVNetId: 'Reserved from VNET %s',
  GuacamoleConnections: 'Guacamole Connections',
  Lease: 'Lease',
  Leases: 'Leases',
  HoldIP: 'Hold IP',
  Resource: 'Resource',
  /* Virtual Network schema - driver configuration */
  NetworkMode: 'Network mode',
  CustomVNMAD: 'Network driver (VN_MAD)',
  Bridge: 'Bridge',
  BridgeType: 'Bridge type',
  BridgeConcept:
    'This lets you specify the name of the bridge to be created in the hosts.',
  BridgeSwitch: 'Custom name for bridge',
  BridgeSwitchConcept:
    'If enabled, you have to define the name of the bridge. Otherwise, OpenNebula will create the name of the bridge with the "onebr" prefix.',
  PhysicalDevice: 'Physical device',
  PhysicalDeviceConcept:
    'Device name of the physical network card in the host to route traffic to. Example: eth0',
  PhysicalDeviceSwitch: 'Use private host networking or a user-defined bridge',
  PhysicalDeviceSwitchConcept:
    "If enabled, OpenNebula won't assign any physical interface to the bridge. If the bridge is OpenNebula managed, by default it will only allow local host communication.",
  TargetIdentifierConcept:
    'Type the identifiers of the resources the rule applies to (e.g. 2,3) and press ENTER',
  VLANTagged: 'Specify a range of VLANs that are allowed for the VM traffic',
  VLANTaggedConcept:
    'Type a VLAN ID (e.g. 100) or a VLAN range (e.g. 101-104) and press ENTER',
  VLANTaggedSwitch: 'Perform VLAN filtering and trunking',
  VLANTaggedSwitchConcept: 'Limit the allowed VLAN to trunk in the VM ports',
  DPDK: 'Enable DPDK datapath',
  DPDKConcept:
    'Use the Open vSwitch DPDK datapath. Requires host support and a preconfigured DPDK-enabled OVS bridge.',
  MacSpoofingFilter: ' MAC spoofing filter',
  IpSpoofingFilter: ' IP spoofing filter',
  MTU: 'MTU of the interface',
  MTUConcept: 'Maximum Transmission Unit',
  QinQ: 'Configure Q-in-Q network',
  CVLANS: 'Customer VLAN IDs',
  CVLANSConcept:
    'Type a Customer VLAN ID (e.g. 100) or a Customer VLAN range (e.g. 101-104) and press ENTER',
  SignatureVersion: 'Signature version',
  QinQType: 'Tag Protocol Identifier (TPID)',
  QinQTypeConcept:
    'Tag Protocol Identifier (TPID) for the service VLAN tag. Use 802.1ad for TPID 0x88a8 or 802.1q for TPID 0x8100',
  IPLinkConf: 'Options passed to ip cmd',
  IPLinkConfConcept:
    'Type an option and its value with the following format: option=value (e.g. tos=3 or udp6zerocsumrx=) and press ENTER',
  VlanId: 'VLAN ID',
  AutomaticVlanId: 'Automatic VLAN ID',
  VxlanMode: 'VXLAN mode',
  VxlanModeConcept: 'Multicast protocol for multi destination BUM traffic',
  VxlanTunnelEndpoint: 'VXLAN Tunnel endpoint',
  VxlanTunnelEndpointConcept: 'Tunnel endpoint communication type',
  VxlanMulticast: 'VXLAN Multicast',
  VxlanMulticastConcept:
    'Base multicast address for each VLAN. The MC address is :vxlan_mc + :vlan_id',
  IpConfiguration: 'IP Configuration',
  IpConfigurationConcept:
    'Options passed to ip cmd on operations specific to this Virtual Network',
  OuterVlanId: 'Outer VLAN ID',
  AutomaticOuterVlanId: 'Automatic Outer VLAN ID',
  Sriov: 'Configure SRIOV network',
  SpoofCheck: 'VF MAC Spoofing filter',
  SpoofCheckConcept:
    'Prevents the VF from sending outbound traffic with unauthorized source MAC addresses.',
  TrustCheck: 'VF Trust',
  TrustCheckConcept:
    'Grants the VF elevated privileges to enter promiscuous mode.',
  InvalidAttribute: 'Invalid attribute',
  /* Virtual Network schema - address range */
  Address: 'Address',
  Addresses: 'Addresses',
  AddressRange: 'Address Range',
  AddressRanges: 'Address Ranges',
  AddAddressRange: 'Add Address Range',
  AddSecurityGroup: 'Add Security Group',
  TotalIPs: 'Total IPs',
  FirstIP: 'First IP',
  LastIP: 'Last IP',
  FirstMAC: 'First MAC',
  LastMAC: 'Last MAC',
  FirstIPv4Address: 'First IPv4 address',
  FirstIPv6Address: 'First IPv6 address',
  FirstMacAddress: 'First MAC address',
  PrefixLength: 'Prefix length',
  PrefixLengthConcept: 'Length of the prefix to configure VM interfaces',
  CannotModifySharedWithLeases:
    'Shared can only be updated when the address range has no leases',
  SLAAC: 'SLAAC',
  IPv6GlobalPrefix: 'IPv6 Global prefix',
  IPv6ULAPrefix: 'IPv6 ULA prefix',
  IPAMDriver: 'IPAM driver',
  InvalidAddress: 'Invalid address',
  InvalidIPv4: 'Invalid IPv4',
  InvalidIPv6: 'Invalid IPv6',
  InvalidMAC: 'Invalid MAC',
  DisabledAddressRangeInForm:
    'Address Ranges need to be managed in the individual Virtual Network panel',
  /* Virtual Network schema - QoS */
  QoS: 'QoS',
  InboundTraffic: 'Inbound traffic',
  OutboundTraffic: 'Outbound traffic',
  SelectQOS: 'Select QoS',
  /* Virtual Network schema - reserve */
  ReservationFromVirtualNetwork: 'Reservation from Virtual Network',
  CanSelectAddressFromAR:
    'You can select the addresses from an specific Address Range',
  NumberOfAddresses: 'Number of addresses',
  AddToNewVirtualNetwork: 'Add to a new Virtual Network',
  AddToExistingReservation: 'Add to an existing Reservation',
  AddHostProvision: 'Add Host to Provision',
  AddHostProvisionSuccess: 'Host(s) added to provision successfully',
  DeleteHostProvisionSuccess: 'Host(s) deleted from provision successfully',
  DeleteVnetProvisionSuccess: 'Vnet(s) deleted from provision successfully',
  AddIpsProvision: 'Add public IPs',
  AddIpsProvisionSuccess: 'Public IPs added to the provision',
  DeleteIpsProvisionSuccess: 'IP deleted',
  DeleteHostProvision: 'Delete Provision Hosts',
  NumberOfHostsToAdd: 'Number of Hosts to Add',
  NumberOfIPsToAdd: 'Number of IPs to add',
  SelectNewHostsToAdd: 'Select New Hosts to Add',
  SelectNewVnetsToAdd: 'Select New Vnets to Add',
  FirstAddress: 'First address',
  IpOrMac: 'IP or MAC',
  MessageQos:
    'These values apply to each VM interface individually, they are not global values for the Virtual Network',

  /* security group schema */
  Security: 'Security',
  TCP: 'TCP',
  UDP: 'UDP',
  ICMP: 'ICMP',
  ICMPV6: 'ICMPv6',
  IPSEC: 'IPsec',
  VRRP: 'VRRP',
  Outbound: 'Outbound',
  Inbound: 'Inbound',
  Any: 'Any',
  Protocol: 'Protocol',
  IcmpType: 'ICMP Type',
  IcmpTypeV6: 'ICMPv6 Type',
  TotalUpdatedVms: 'Total updated VMs',
  TotalOutdatedVms: 'Total outdated VMs',
  TotalErrorVms: 'Total error VMs',
  TotalRules: 'Total rules',
  UpdatedVms: 'Updated VMs',
  OutdatedVms: 'Outdated VMs',
  ErrorVms: 'Error VMs',

  /* Host schema */
  SearchHosts: 'Search hosts',
  IM_MAD: 'IM MAD',
  VM_MAD: 'VM MAD',
  HypervisorIsRequired: 'Hypervisor type is a required field',
  Wilds: 'Wilds',
  Wild: 'Wild',
  Zombies: 'Zombies',
  Numa: 'NUMA',
  NumaLower: 'Numa',
  Hostname: 'Hostname',
  /* Host schema - capacity */
  AllocatedMemory: 'Allocated Memory',
  AllocatedCpu: 'Allocated CPU',
  CpuAllocated: 'CPU allocated',
  MemoryAllocated: 'Memory allocated',
  RealMemory: 'Real Memory',
  RealCpu: 'Real CPU',
  Cpu: 'CPU',
  Gpu: 'GPU',
  GpuUtilization: 'Utilization',
  GpuMemoryBandwidthUtilization: 'Memory bandwidth utilization',
  NvswitchPartitions: 'NVSwitch partitions',
  PartitionId: 'Partition ID',
  GpuCount: 'GPU count',
  GpuIds: 'GPU IDs',
  GpuPciAddresses: 'GPU PCI addresses',
  CpuHost: 'Host CPU',

  Overcommitment: 'Overcommitment',
  /* Host schema - template */
  ISOLCPUS: 'Isolated CPUS',
  FreeCPU: 'Free CPU',
  UsedCPU: 'Used CPU',
  CpuUsage: 'CPU Usage',
  FreeMemory: 'Free Memory',
  UsedMemory: 'Used memory',
  Wattage: 'Wattage',
  PowerDraw: 'Power draw',

  TemplateToIsolateCpus:
    'Comma separated list of CPU IDs that will be isolated from the NUMA scheduler',

  /* Cluster schema */
  CreateCluster: 'Create Cluster',
  'cluster.create.name': 'Name',
  'cluster.create.description': 'Description',
  'cluster.create.general.info': 'Cluster info',
  CreatingCluster: 'Creating cluster %s',
  DeprovisioningCluster: 'Deprovisioning cluster %s',
  DeletingCluster: 'Deleting cluster %s',
  AddingHostCluster: 'Adding host/s to cluster %s',
  DeletingHostCluster: 'Deleting host/s from cluster %s',
  RecoveringCluster: 'Recovering cluster %s',

  /* Cluster schema - capacity */
  ReservedMemory: 'Allocated Memory',
  ReservedCpu: 'Allocated CPU',

  /* Marketplace App schema */
  'marketplace.configuration.title': 'Configuration attributes',
  'marketplace.form.create.general.type': 'Storage backend',
  'marketplace.form.create.help.link':
    'See OpenNebula documentation to get more details about marketplaces.',
  'marketplace.general.help.title': 'Marketplace',
  'marketplace.general.help.paragraph.1':
    'OpenNebula Marketplaces provide a simple way to integrate your cloud with popular application/image providers. Think of them as external datastores. A Marketplace can be:',
  'marketplace.general.help.paragraph.2.1':
    'Public: accessible universally by all OpenNebula installations.',
  'marketplace.general.help.paragraph.2.2':
    'Private: local within an organization and specific for a single OpenNebula (a single zone) or shared by a federation (a collection of zones).',
  'marketplace.general.help.paragraph.3':
    'Please, select Name, Description and Storage backend of the Marketplace.',

  'marketplace.form.configuration.one.url': 'Endpoint URL for marketplace',
  'marketplace.form.configuration.one.help.paragraph.1':
    'The OpenNebula Marketplace is a catalog of virtual appliances ready to run in OpenNebula environments available at ',
  'marketplace.form.configuration.one.help.paragraph.1.link':
    'http://marketplace.opennebula.io/appliance',
  'marketplace.form.configuration.one.help.paragraph.2':
    'Please, fill the configuration attributes for Markeplace OpenNebula Systems.',
  'marketplace.form.configuration.one.help.link':
    'See OpenNebula documentation to get more details about OpenNebula Systems marketplaces.',

  'marketplace.form.configuration.http.path': 'Marketapp directory path',
  'marketplace.form.configuration.http.path.tooltip':
    'Absolute directory path to place images (the HTTP server document root) in the Front-end or in the Hosts pointed at by the Storage bridge list',
  'marketplace.form.configuration.http.bridge': 'Storage bridge list',
  'marketplace.form.configuration.http.bridge.tooltip':
    'Space separated list of servers to access the public directory. If not defined, the public directory will be local to the Front-end',
  'marketplace.form.configuration.http.help.paragraph.1':
    'This Marketplace uses a conventional HTTP server to expose the images (Marketplace Appliances) uploaded to the Marketplace. The image will be placed in a specific directory (available on or at least accessible from the Front-end), that must be also served by a dedicated HTTP service.',
  'marketplace.form.configuration.http.help.paragraph.2':
    'Please, fill the configuration attributes for HTTP Marketplace.',
  'marketplace.form.configuration.http.help.link':
    'See OpenNebula documentation to get more details about HTTP marketplaces.',

  'marketplace.form.configuration.s3.accessKey': 'Access Key Id',
  'marketplace.form.configuration.s3.accessKey.tooltip':
    'The access key of the S3 user',
  'marketplace.form.configuration.s3.secretAccessKey': 'Secret Access Key',
  'marketplace.form.configuration.s3.secretAccessKey.tooltip':
    'The secret key of the S3 user',
  'marketplace.form.configuration.s3.bucket': 'S3 bucket to store marketapps',
  'marketplace.form.configuration.s3.bucket.tooltip':
    'The bucket where the files will be stored',
  'marketplace.form.configuration.s3.region': 'Region',
  'marketplace.form.configuration.s3.region.tooltip':
    'The region to connect to. If you are using Ceph-S3 any value here will work',
  'marketplace.form.configuration.s3.aws': 'Use Amazon AWS S3 Service',
  'marketplace.form.configuration.s3.aws.toolkit':
    'Check in case that Amazon AWS S3 Service will be used instead Ceph S3',
  'marketplace.form.configuration.s3.endpoint': 'Endpoint URL for marketplace',
  'marketplace.form.configuration.s3.endpoint.tooltip':
    'This is only required if you are connecting to a service other than Amazon AWS S3. Preferably don’t use an endpoint that includes the bucket as the leading part of the host’s URL',
  'marketplace.form.configuration.s3.totalMB': 'Total Marketplace size in MB',
  'marketplace.form.configuration.s3.totalMB.tooltip':
    'This parameter defines the total size of the Marketplace in MB. It defaults to 1048576 (MB).',
  'marketplace.form.configuration.s3.readLength': 'Read block length in MB',
  'marketplace.form.configuration.s3.readLength.tooltip':
    'Split the file into chunks of this size in MB, never user a value larger than 100. Defaults to 32 (MB).',
  'marketplace.form.configuration.s3.help.paragraph.1':
    'This Marketplace uses an S3 API-capable service as the Back-end. This means Marketplace Appliances will be stored in the official AWS S3 service , or in services that implement that API, like Ceph Object Gateway S3.',
  'marketplace.form.configuration.s3.help.paragraph.2':
    'Please, fill the configuration attributes for S3 Marketplace.',
  'marketplace.form.configuration.s3.help.link':
    'See OpenNebula documentation to get more details about S3 marketplaces.',

  'marketplace.form.configuration.linuxcontainers.imageSize':
    'Size in MB for the image holding the rootfs',
  'marketplace.form.configuration.linuxcontainers.filesystem':
    'Filesystem used for the image',
  'marketplace.form.configuration.linuxcontainers.format':
    'Image block file format',
  'marketplace.form.configuration.linuxcontainers.skip_untested':
    'Include only apps with support for context',
  'marketplace.form.configuration.linuxcontainers.cpu': 'VMTemplate CPU',
  'marketplace.form.configuration.linuxcontainers.vcpu': 'VMTemplate VCPU',
  'marketplace.form.configuration.linuxcontainers.memory': 'VMTemplate MEMORY',
  'marketplace.form.configuration.linuxcontainers.privileged':
    'Security mode of the Linux Container',
  'marketplace.form.configuration.linuxcontainers.help.paragraph.1.1': 'The ',
  'marketplace.form.configuration.linuxcontainers.help.paragraph.1.2':
    'Linux Containers image server ',
  'marketplace.form.configuration.linuxcontainers.help.paragraph.1.3':
    'hosts a public image server with container images for LXC. OpenNebula’s Linux Containers marketplace enable users to easily download, contextualize and add Linux containers images to an OpenNebula datastore.',
  'marketplace.form.configuration.linuxcontainers.help.paragraph.1.link':
    'https://images.linuxcontainers.org/',
  'marketplace.form.configuration.linuxcontainers.help.paragraph.2':
    'Please, fill the configuration attributes for Linux Containers Marketplace.',
  'marketplace.form.configuration.linuxcontainers.help.link':
    'See OpenNebula documentation to get more details about Linux Containers marketplaces.',

  'marketplace.types.one': 'OpenNebula Systems',
  'marketplace.types.http': 'HTTP',
  'marketplace.types.s3': 'Amazon S3',
  'marketplace.types.dockerhub': 'DockerHub',
  'marketplace.types.dockerRegistry': 'Docker Registry',
  'marketplace.types.linuxcontainers': 'Linux Containers',

  'marketplace.form.configuration.url': 'Base URL of the Marketplace',

  /* Marketplace App - general */
  MarketplaceApp: 'Marketplace app',
  RegisteredAt: 'Registered %s',
  Registered: 'Registered',

  LastBackupTime: 'Last Backup Time: %s',
  LastBackupTimeInfo: 'Last backup time',
  LastBackupDuration: 'Last Backup Duration',
  Version: 'Version',
  AppTemplate: 'App Template',
  TemplatesForTheApp: 'Templates for the App',
  TemplatesForTheAppConcept: `
    VM Template to be created. A DISK element pointing to the App Image will be
    automatically added when the App is exported`,
  ImportIntoDatastore: 'Import into Datastore',
  DownloadAppToOpenNebula: 'Download App to OpenNebula',
  DownloadApp: 'Download App',
  DownloadConecctionFile: 'Download connection file.',
  DownloadConnectionRDP: 'This file is for the Microsoft remote desktop app',
  DownloadConnectionVNC: 'This file is for the TigerVNC Viewer app',
  DownloadDefaultImage: 'Download Default Virtual Router Image',
  ExportAppNameConcept:
    'Name that the resource will get for description purposes',
  ExportTemplateNameConcept: `
    The following template will be created in OpenNebula
    and the previous images will be referenced in the disks`,
  ExportAssociateApp: 'Export associated VM templates/images',
  ImportAssociateApp: 'Import associated VM templates/images',
  SelectResourceToCreateTheApp: 'Select the resource to create the App',
  SelectImageToCreateTheApp: 'Select the Image to create the App',
  SelectImageToCreateTheAppConcept:
    'Only Images stored in a datastore that supports Marketplace exports are shown here',
  SelectBackupImage: 'Select backup image',
  SelectVmToCreateTheApp: 'Select the VM to create the App',
  SelectVmToCreateTheAppConcept:
    'Only VMs in the POWEROFF state can be used to create a Marketplace App',
  SelectVmTemplateToCreateTheApp: 'Select the VM Template to create the App',
  SelectMarketplaceToCreateTheAppConcept:
    'Only Marketplaces in the current zone whose driver supports creating apps are shown here',

  /* Image schema */
  /* Image - general */
  Limit: 'Limit',
  BasePath: 'Base path',
  FileSystemType: 'Filesystem type',
  Persistent: 'Persistent',
  NonPersistent: 'Non Persistent',
  RunningVMs: 'Running VMs',
  TotalVMs: 'Total VMs',
  RunningVMsLower: 'Running Vms',
  Rvms: 'Rvms',
  /* Disk - general */
  DiskType: 'Disk type',
  SizeOnInstantiate: 'Size on instantiate',
  SizeOnInstantiateConcept: `
    The size of the disk will be modified to match
    this size when the template is instantiated`,
  TargetDevice: 'Target device',
  TargetDeviceConcept: `
    Device to map image disk.
    If set, it will overwrite the default device mapping`,
  BusAdapterController: 'Bus adapter controller',
  Cache: 'Cache',
  EnableDistributedCache: 'Enable the distributed cache',
  CachePath: 'Absolute directory where cached images will be stored.',
  RFC1123:
    'Must be lowercase alfanumeric or hyphens, and start/end with an alfanumeric character.',
  RFC1123MaxLength: 'Maximum 63 characters allowed.',
  RFC1123Tooltip: `
    This field must follow the RFC 1123 standard for hostnames. It must be lowercase alphanumeric or hyphens, and start/end with an alphanumeric character. Maximum 63 characters allowed.
  `,
  ModelDescriptionTooltip: `
    Describe what this model is intended for.
  `,
  CacheMaxSize:
    'Maximum percentage of disk (cache path), to be allocated for caching.',
  CacheUpstreams:
    "List of one or more central cache hostnames or IPs (e.g., 'hostname0,hostname1'). Leave empty to disable central caches.",
  CacheMinAge: 'Minimum age before a cached image can be evicted.',
  IoPolicy: 'IO Policy',
  Discard: 'Discard',
  IopsSize: 'Size of IOPS per second',
  ThrottlingBytes: 'Throttling (Bytes/s)',
  ThrottlingIOPS: 'Throttling (IOPS)',
  TotalValue: 'Total value',
  TotalMaximum: 'Total maximum',
  TotalMaximumLength: 'Total maximum length',
  ReadValue: 'Read value',
  ReadMaximum: 'Read maximum',
  ReadMaximumLength: 'Read maximum length',
  WriteValue: 'Write value',
  WriteMaximum: 'Write maximum',
  WriteMaximumLength: 'Write maximum length',
  Cbt: 'CBT',
  SnapshotFrequency: 'Snapshot Frequency in seconds',
  IoThreadId: 'IOTHREAD id',
  Serial: 'Serial',
  SerialConcept: `This field represents a unique identifier for the image`,
  MountPoint: 'Mount Point',
  MountTag: 'Mount Tag',
  IoThreadIdConcept: `
    Iothread id used by this disk. Default is round robin.
    Can be used only if IOTHREADS > 0. If this input is disabled
    please first configure IOTHREADS value on OS & CPU -> Features`,
  ImageLocation: 'Image Location',

  /* User inputs */
  ErrorUserInputDuplicated: 'User input name already exists',
  AuthDriver: 'Auth Driver',
  PasswordHash: 'Password Hash',
  TokenPasswordHash: 'Token Password Hash',
  UserInputsService: 'Service Inputs',
  UserInputsRole: 'Roles Inputs',
  UserInputsConcept: `
    These attributes must be provided by the user when a new VM is instantiated.
    They will be included in the VM context`,
  Fixed: 'Fixed',
  Range: 'Range',
  MinRange: 'Min range',
  MaxRange: 'Max range',
  RangeFloat: 'Range float',
  List: 'List',
  ListMultiple: 'List multiple',
  Boolean: 'Boolean',
  Number: 'Number',
  PositiveNumber: 'Enter a positive finite number.',
  NumberFloat: 'Number float',
  Text: 'Text',
  Text64: 'Text64',
  AnyValue: 'Any value',
  Value: 'Value',
  Options: 'Options',
  UIOptionsConcept:
    'Comma-separated list of options for the drop-down select input',
  Min: 'Min',
  Max: 'Max',
  DefaultValue: 'Default value',
  Mandatory: 'Mandatory',
  PressKeysToAddAHost: 'Add a hostname or IP address and press %s',
  PressKeysToAddAValue: 'Press any of the following keys to add a value: %s',
  MandatoryUserInputs: 'Show only mandatory inputs',
  Suggestion: 'Suggestion',
  /** Security Groups */
  Start: 'Start',
  Rules: 'Rules',
  AddRule: 'Add Rule',
  PortRange: 'Port Range',
  FirstIPIPv6Address: 'First IP/IPv6 address',
  Traffic: 'Traffic Direction',
  TargetNetwork: 'Target Network',
  AnyNetwork: 'Any Network',
  ManualNetwork: 'Manual Network',
  OpennebulaVirtualNetwork: 'OpenNebula Virtual Network',
  SelectNewNetwork: 'Please select a network from the list',
  NewNetwork: 'New Network',
  NewUserInput: 'New User input',
  MessageAddSecGroupDefault:
    'The default Security Group 0 is automatically added to new Virtual Networks',
  NotVmsCurrentySecGroups:
    'There are currently no VMs associated with this Security Group',
  CommitMessageSecGroups: `
    Please note: each time the rules are edited, the commit operation is done automatically.
    This action will force the propagation of security group changes to VMs.
    The operation takes time to iterate over all VMs in the security group,
    the progress can be checked in the "VMs" panel.`,
  RecoverCommitMessageSecGroups:
    'If set the commit operation will only operate on outdated and error VMs',
  EnterTraffic: 'Enter traffic direction',
  EnterProtocol: 'Enter Protocol',
  EnterRange: 'Enter Range',
  EnterRangeType: 'Enter Range Type',
  EnterTarget: 'Enter Target',
  EnterIP: 'Enter IP Address',
  /** Image */
  NotVmsCurrently: 'There are currently no VMs associated with this image',
  NotSnapshotCurrently:
    'There are currently no snapshots associated with this image',

  /* Virtual Network port mirroring */
  PortMirroring: 'Port Mirroring',
  MirrorOnNetwork: 'Port mirror on %1$s #%2$s',
  MirrorVMSearch: 'Search by name or ID',
  MirrorVMSearchInterface: 'Choose an interface',
  MirrorChooseVMFirst: 'Choose a virtual machine first',
  MirrorCreate: 'Create mirror',
  MirrorEdit: 'Edit mirror',
  MirrorDelete: 'Delete mirror',
  MirrorTrafficSource: 'Traffic source',
  MirrorReview: 'Review',
  MirrorDestination: 'Destination',
  MirrorChooseDestinationType: 'Choose a type to set its destination.',
  MirrorDestinationKey: 'key %s',
  MirrorDirection: 'Direction',
  MirrorDirectionDescription: 'Which direction of traffic to copy.',
  MirrorDirectionIn: 'In',
  MirrorDirectionOut: 'Out',
  MirrorDirectionBoth: 'Both',
  MirrorUnsupportedDriver:
    'Port mirroring requires an Open vSwitch or Open vSwitch VXLAN network',
  MirrorOutputVLAN: 'Output VLAN',
  MirrorOutputVLANHint:
    'A VLAN ID from 1 to 4094 that carries the copied traffic.',
  MirrorRemoteIP: 'Remote IP',
  MirrorRemoteIPHint: 'IPv4 address that receives the copied traffic.',
  MirrorLocalIP: 'Local IP',
  MirrorNotSet: 'Not set',
  MirrorLocalIPHint: 'IPv4 address or interface reference, e.g. interface:eth0',
  MirrorInvalidLocalIP:
    'Enter an IPv4 address or an interface reference such as interface:eth0',
  MirrorERSPANType: 'ERSPAN type',
  MirrorERSPANTypeConcept:
    'ERSPAN packet format supported by the collector. Type II includes a source index; Type III includes a hardware ID. Select the format expected by your collector.',
  MirrorERSPANKey: 'ERSPAN key',
  MirrorERSPANKeyConcept:
    "Session identifier carried in the ERSPAN packets, allowing the collector to distinguish mirroring sessions. Enter a decimal whole number from 0 to 1023, matching the collector's configuration where required.",
  MirrorERSPANKeyHint: 'A whole number from 0 to 1023.',
  MirrorERSPANIndex: 'ERSPAN index',
  MirrorERSPANIndexConcept:
    'Source identifier carried in Type II packets, allowing the collector to distinguish mirrored sources. Enter a decimal whole number from 0 to 1048575. Defaults to 0 if omitted.',
  MirrorERSPANHWID: 'ERSPAN hardware ID',
  MirrorERSPANHWIDConcept:
    'Hardware identifier carried in Type III packets, allowing the collector to distinguish originating devices. This is a configured identifier, not a value discovered from the host hardware. Enter a decimal whole number from 0 to 63. Defaults to 0 if omitted.',
  MirrorSourceInterfaces: 'Source interfaces',
  MirrorSourceInterfacesDescription:
    'Each row is one interface of a virtual machine on %s. Only virtual machines with an interface on this network are listed.',
  MirrorSourceVLANs: 'Source VLAN IDs',
  MirrorSourceVLANsTitle: 'Source VLANs',
  MirrorNoSourceInterfaces: 'No source interfaces selected.',
  MirrorNoIPAddress: 'No IP address',
  MirrorVM: 'Virtual machine',
  MirrorInterface: 'Interface',
  MirrorAddSource: 'Add source',
  MirrorRemoveSource: 'Remove source',
  MirrorAutoSelectedInterface:
    "Selected automatically. It's the only interface on this network",
  MirrorInterfacesOnNetwork: '%1$s interfaces on this network',
  MirrorSourceUnavailable:
    'This interface is no longer available on the current network',
  MirrorSourceLoadError:
    'Could not load virtual machines. Refresh to try again.',
  MirrorNoSourceVMs:
    'No visible virtual machines have an interface on this network',
  MirrorDuplicateSource: 'Each VM/interface pair can only be selected once',
  MirrorInvalidVLAN: 'Enter a whole VLAN ID between 0 and 4094',
  MirrorDuplicateVLAN: 'Each source VLAN ID can only be added once',
  MirrorVLANHint:
    'VLAN IDs from 0 to 4094. Separate IDs with Enter, a space or a comma',
  MirrorEditSourcesHint:
    'Add or remove source interfaces from the mirror details',
  MirrorInvalidConfiguration: 'Check the configuration and traffic sources',
  MirrorGone: 'This mirror no longer exists. Refresh the network.',
  MirrorCreated: 'Mirror created',
  MirrorUpdated: 'Mirror updated',
  MirrorDeleted: 'Mirror deleted',

  /* Validation */
  /* Validation - mixed */
  'validation.mixed.default': 'Is invalid',
  'validation.mixed.required': 'Is a required field',
  'validation.mixed.oneOf': 'Must be one of the following values',
  'validation.mixed.notOneOf': 'Must not be one of the following values: %s',
  'validation.mixed.notType': 'Invalid type',
  'validation.mixed.notType.string': 'Must be a string type',
  'validation.mixed.notType.number': 'Must be a number type',
  'validation.mixed.notType.date': 'Must be a date type',
  'validation.mixed.notType.boolean': 'Must be a boolean type',
  'validation.mixed.notType.object': 'Must be an object type',
  'validation.mixed.notType.array': 'Must be an array type',
  'validation.mixed.defined': 'Must be defined',
  /* Validation - string */
  'validation.string.length': 'Must be exactly %s characters',
  'validation.string.min': 'Must be at least %s characters',
  'validation.string.max': 'Must be at most %s characters',
  'validation.string.matches': 'Must match the following: "%s"',
  'validation.string.email': 'Must be a valid email',
  'validation.string.url': 'Must be a valid URL',
  'validation.string.uuid': 'Must be a valid UUID',
  'validation.string.trim': 'Must be a trimmed string',
  'validation.string.lowercase': 'Must be a lowercase string',
  'validation.string.uppercase': 'Must be a upper case string',
  'validation.string.invalidFormat': 'File has invalid format',
  /* Validation - number */
  'validation.number.min': 'Must be greater than or equal to',
  'validation.number.max': 'Must be less than or equal to',
  'validation.number.lessThan': 'Must be less than',
  'validation.number.moreThan': 'Must be greater than %s',
  'validation.number.positive': 'Must be a positive number',
  'validation.number.negative': 'Must be a negative number',
  'validation.number.integer': 'Must be an integer',
  'validation.number.isDivisible': 'Should be divisible by %s',
  'validation.number.isFinite': 'Must be a valid number',
  'validation.number.isFloat': 'Must be a floating point number',
  /* Validation - date  */
  'validation.date.min': 'Must be later than %s',
  'validation.date.max': 'Must be at earlier than %s',
  /* Validation - boolean  */
  'validation.boolean.isValue': 'Must be %s',
  /* Validation - object  */
  'validation.object.noUnknown': 'Has unspecified keys: %s',
  /* Validation - array  */
  'validation.array.min': 'Must have at least %s item(s) to act as a default',
  'validation.array.max': 'Must have less than or equal to %s item(s)',
  'validation.array.length': 'Must have %s item(s)',

  /* system - groups */
  'groups.users.total': 'Total users: %1$s',
  'groups.name': 'Group name',
  'groups.adminUser.title': 'Create an administrator user',
  'groups.adminUser.validation': 'Username must not contain spaces',
  'groups.views.title': 'Views',
  'groups.general.info':
    'New groups are automatically added to the default VDC',
  'groups.system.defaultImagePersistentNew.title':
    'Make new images persistent by default',
  'groups.system.defaultImagePersistentNew.tooltip':
    'Control the default value for the PERSISTENT attribute on image creation (oneimage create).',
  'groups.system.defaultImagePersistent.title':
    'Make save-as and clone images persistent by default',
  'groups.system.defaultImagePersistent.tooltip':
    'Control the default value for the PERSISTENT attribute on image creation (oneimage clone, onevm disk-saveas). If blank images will inherit the persistent attribute from the base image.',
  'groups.permissions.resources': 'More resources',
  'groups.permissions.view.section': 'Permissions - View',
  'groups.permissions.view.section.concept':
    "This will create new ACL Rules to define which virtual resources this group's users will be able to view.",
  'groups.permissions.view.check':
    'Allow users to view the VMs and Services of other users in the same group',
  'groups.permissions.view.check.concept':
    'An ACL Rule will be created to give users in this group access to all the resources in the same group.',
  'groups.permissions.create.section': 'Permissions - Create',
  'groups.permissions.create.section.concept':
    "This will create new ACL Rules to define which virtual resources this group's users will be able to create.",
  'groups.permissions.create.documents': 'Documents',
  'groups.permissions.create.documents.concept':
    'Documents are a special tool used for general purposes, mainly by OneFlow. If you want to enable users of this group to use service composition via OneFlow, let it checked.',
  'groups.permissions.help.title': 'Permissions of a group',
  'groups.permissions.help.paragraph.1':
    'Select the permissions that the users who belong to the group will have.',
  'groups.permissions.help.paragraph.2':
    'On "Permissions - Create" select if the users could or not create the resources that are select.',
  'groups.permissions.help.paragraph.3':
    'On "Permissions - View" select if the users could or not view resources that other users of the group have created.',
  'groups.views.group.section': 'Views - Groups',
  'groups.views.group.tooltip':
    'Select the default view and the views that any user on the group could use',
  'groups.views.admin.section': 'Views - Admin',
  'groups.views.admin.tooltip':
    'Select the default view and the views that only the admin users of the group could use',
  'groups.views.default': 'Default view',
  'groups.views.help.title': 'Views of a group',
  'groups.views.help.paragraph.1':
    'Select the views that the users who belong to the group will have.',
  'groups.views.help.paragraph.2':
    'On "Views - Groups" select the views and the default view for a regular user of the group.',
  'groups.views.help.paragraph.3':
    'On "Views - Admin" select the views and the default view for an admin user of the group.',
  'groups.actions.edit.admins': 'Edit administrators',
  'groups.actions.edit.admins.form': 'Select the administrators',
  'groups.actions.edit.users.form': 'Select the users',
  'groups.actions.edit.admins.success': 'Administrators updated',
  'groups.actions.add.user.success': 'Users updated',
  'groups.actions.add.user': 'Add users',
  'groups.actions.remove.user': 'Remove users',
  'groups.actions.add-vlan-rule': 'Add VLAN rule',
  'groups.actions.update-vlan-rule': 'Update VLAN rule',
  'groups.actions.vlan-rule.hint':
    'This VLAN rule will apply to all VN templates',
  'groups.view.admin.name': 'Admin view',
  'groups.view.admin.description': 'View used by admin users',
  'groups.view.user.name': 'User view',
  'groups.view.user.description': 'View used by regular users',
  'groups.view.cloud.name': 'Cloud view',
  'groups.view.cloud.description': 'View used by cloud users',
  'groups.view.groupadmin.name': 'Admin group view',
  'groups.view.groupadmin.description':
    'View used by the admin users of the group',
  'groups.view.aioperator.name': 'AI Operator view',
  'groups.view.aioperator.description':
    'View used by AI operators with KUbernetes and Inference sections',

  /* User */
  'users.actions.add.to.group': 'Add to group',
  'users.actions.remove.from.group': 'Remove from group',
  'user.actions.edit.group.success': 'Group updated',
  'users.actions.change.primary.group': 'Change primary group',

  /* Showback */
  'showback.title': 'Showback',
  'showback.button.getShowback': 'Get showback',
  'showback.button.calculateShowback': 'Calculate showback',
  'showback.button.help.paragraph.1':
    'Generate showback data to the interval selected in start and end date. After generate the showback data, you can access to the reports on the user or group Showback details. ',

  /* system - acls */
  'acls.create.selection.title': 'Create ACL',
  'acls.create.selection.subtitle': 'Choose how you want to define this rule.',
  'acls.create.normal.title': 'From Form',
  'acls.create.normal.subtitle':
    'Build the rule step by step — pick who it applies to, the affected resources, and allowed operations.',
  'acls.create.string.title': 'From String',
  'acls.create.string.subtitle':
    'Paste a raw ACL rule directly, e.g. @1 IMAGE/#0 USE #0. For power users who know the syntax.',
  'acls.table.actions.create.string': 'Create from string',

  'acls.table.types.icons': 'Icons',
  'acls.table.types.names': 'Names',
  'acls.table.types.cli': 'CLI',
  'acls.table.types.resources': 'Resources',
  'acls.table.types.rule': 'Rule',
  'acls.table.types.readablerule': 'Readable Rule',
  'acls.table.types.button': 'Table view',
  'acls.table.types.title': 'Change to view:',

  'acls.table.card.rule.user.tooltip': 'Rule applies to user: %1$s',
  'acls.table.card.rule.group.tooltip': 'Rule applies to group: %1$s',
  'acls.table.card.rule.cluster.tooltip': 'Rule applies to cluster: %1$s',
  'acls.table.card.rule.all.tooltip': 'Rule applies to all',
  'acls.table.card.rule.zone.tooltip': 'Rule applies to zone: %1$s',
  'acls.table.card.rule.zone.tooltip.all': 'Rule applies to all zones',
  'acls.table.card.resources.individual.tooltip':
    'Resources with identifier: %1$s',
  'acls.table.card.resources.group.tooltip': 'Resources owned by group: %1$s',
  'acls.table.card.resources.cluster.tooltip':
    'Resources owned by cluster: %1$s',
  'acls.table.card.resources.all.tooltip': 'Resources owned by all',
  'acls.table.card.resources.owned': 'Resources owned by',

  'acls.table.filter.string': 'String rule',
  'acls.table.filter.resources.user.id': 'Resource identifier id',
  'acls.table.filter.resources.user.name': 'Resource identifier name',
  'acls.table.filter.resources.user.type': 'Resource identifier type',
  'acls.table.filter.user.id': 'User identifier id',
  'acls.table.filter.user.name': 'User identifier name',
  'acls.table.filter.user.type': 'User identifier type',
  'acls.table.filter.zone.id': 'Zone identifier id',
  'acls.table.filter.zone.name': 'Zone identifier name',
  'acls.table.filter.zone.type': 'Zone identifier type',

  'acls.form.create.user.title': 'Users',
  'acls.form.create.user.info':
    'Select whom the rule will apply. Could be an individual user, a group of users or all users.',
  'acls.form.create.user.individual': 'Select which user to apply the rule to',
  'acls.form.create.user.group': 'Select which group to apply the rule to',

  'acls.form.create.resources.title': 'Resources',
  'acls.form.create.resources.info': 'Select affected resources by the rule.',
  'acls.form.create.resources.vm': 'Virtual Machine',
  'acls.form.create.resources.vmtemplate': 'Virtual Machine Template',
  'acls.form.create.resources.vnettemplate': 'Virtual Network Template',

  'acls.form.create.resourcesUser.title': 'Resource identifier',
  'acls.form.create.resourcesUser.info':
    'Select resource owners. Could be an individual user, a group of users, a cluster or all users.',
  'acls.form.create.resourcesUser.individual':
    'Enter the number of the identifier',
  'acls.form.create.resourcesUser.group':
    'Select which group is the owner of the resources',
  'acls.form.create.resourcesUser.cluster':
    'Select which cluster is the owner of the resources',
  Identifier: 'Identifier',

  'acls.form.create.rights.title': 'Rights',
  'acls.form.create.rights.info':
    'Select the allowed operations that this rule will enable.',

  'acls.form.create.zone.title': 'Zone',
  'acls.form.create.zone.info':
    'Select the zone where the rule will apply. Optional unless OpenNebula is configured in a federation.',
  'acls.form.create.zone.zone': 'Select which zone the rule will apply.',

  'acls.form.create.summary.title': 'Summary',
  'acls.form.create.summary.info.rule': 'Rule that will be created: ',
  'acls.form.create.summary.info.translation': 'That means: ',

  'acls.form.create.stringEditor.title': 'String ACL rule',
  'acls.form.create.stringEditor.info':
    'Enter the string rule that will be created. Remember that a rule it is composed by four different components:',
  'acls.form.create.stringEditor.info.user.title': 'User: ',
  'acls.form.create.stringEditor.info.user.info':
    'Composed by an ID definition (#<id> for individual user, @<id> for groups and * for all).',
  'acls.form.create.stringEditor.info.resource.title': 'Resources: ',
  'acls.form.create.stringEditor.info.resource.info':
    "Composed by a list of '+' separated resource types, '/' and an ID definition (#<id> for individual resource, @<id> for groups, %<id> for clusters and * for all).",
  'acls.form.create.stringEditor.info.rights.title': 'Rights: ',
  'acls.form.create.stringEditor.info.rights.info':
    "Is a list of operations (USE, MANAGE, ADMIN and CREATE) separated by the '+' character.",
  'acls.form.create.stringEditor.info.zone.title': 'Zone: ',
  'acls.form.create.stringEditor.info.zone.info':
    'is an ID definition (#<id> for a zone and * for all) of the zones where the rule applies. This last part is optional, and can be ignored unless OpenNebula is configured in a federation.',
  'acls.form.create.stringEditor.info.more':
    'See OpenNebula documentation to get more details ',
  'acls.form.create.stringEditor.info.more.link': 'about ACL rules.',

  'acls.translate.rule': 'Rule',
  'acls.translate.user.id': 'allow user with id',
  'acls.translate.user.group': 'allows users in the group',
  'acls.translate.user.all': 'allows all users',
  'acls.translate.rights': 'the right to perform',
  'acls.translate.and': 'and',
  'acls.translate.operation': 'operation',
  'acls.translate.operations': 'operations',
  'acls.translate.over': 'over',
  'acls.translate.overall': 'over all',
  'acls.translate.resource.id': 'with identifier',
  'acls.translate.resource.group': 'in the group',
  'acls.translate.resource.cluster': 'in the cluster',
  'acls.translate.zone.id': 'in the zone',
  'acls.translate.zone.all': 'in all zones',
  'acls.translate.error': 'ACL rule is NOT valid',

  'acls.form.delete.rule': 'Rule with id',
  'acls.form.delete.means': 'that means',

  Rights: 'Rights',

  StartDate: 'Start Date',
  EndDate: 'End Date',

  /* NIC - card */
  'nic.card.automatic': 'Automatically selected',
  'nic.card.management': 'Management interface',
  'nic.card.rdp': 'Remote Desktop Protocol',
  'nic.card.ssh': 'Secure Shell Protocol',

  /* Data grid translations */
  ColumnMenuLabel: 'Menu',
  ColumnMenuShowColumns: 'Show columns',
  ColumnMenuManageColumns: 'Manage columns',
  ColumnMenuFilter: 'Filter',
  ColumnMenuHideColumn: 'Hide column',
  ColumnMenuUnsort: 'Unsort',
  ColumnMenuSortAsc: 'Sort by ASC',
  ColumnMenuSortDesc: 'Sort by DESC',
  ColumnHeaderSortIconLabel: 'Sort',
  CardView: 'Card View',
  ListView: 'List View',

  /* Success messages */
  SuccessConnectionEstablished: 'Connection established',
  SuccessDownloadDefaultImage: 'Downloaded default image',
  SuccessSupportAttachmentUploaded: 'Attachment uploaded successfully',
  SuccessSupportCommentSent: 'Comment sent successfully',
  SuccessSupportTicketCreated: 'Support ticket created',
  SuccessQuotaUpdated: 'Quota updated successfully for ID %s',
  SuccessRoleActionCompleted: 'Action %s completed on role: %s',
  SuccessPasswordUpdated: 'Password updated successfully!',
  SuccessAuthDriver: 'Authentication driver updated successfully!',
  SuccessPublicSSHKeyUpdated: 'Public SSH Key updated successfully!',
  SuccessPrivateSSHKeyUpdated: 'Private SSH Key updated successfully!',
  SuccessPassphraseSSHKeyUpdated: 'SSH Key Passphrase updated successfully!',
  SuccessACLCreated: 'ACL rule created - #%s',
  SuccessBackupJobCreated: 'BackupJob created - #%s',
  SuccessClusterCreated: 'Cluster created - #%s',
  SuccessClusterUpdated: 'Cluster updated - #%s',
  SuccessClusterDeleted: 'Cluster(s) deleted',
  SuccessDatastoreCreated: 'Datastore created - #%s',
  SuccessDatastoreUpdated: 'Datastore updated - #%s',
  SuccessFileCreated: 'File created - #%s',
  SuccessGroupCreated: 'Group created - #%s',
  SuccessGroupUpdated: 'Group updated - #%s',
  SuccessHookCreated: 'Hook created - #%s',
  SuccessHookUpdated: 'Hook updated - #%s',
  SuccessHostCreated: 'Host created - #%s',
  SuccessImageCreated: 'Image created - #%s',
  SuccessMarketplaceAppCreated: 'Marketplace App created',
  SuccessMarketplaceCreated: 'Marketplace created - #%s',
  SuccessMarketplaceUpdated: 'Marketplace updated - #%s',
  SuccessProviderCreated: 'Provider created - #%s',
  SuccessProviderUpdated: 'Provider updated - #%s',
  SuccessProviderDeleted: 'Provider(s) deleted',
  SuccessProvisionCreated: 'Provision created - #%s',
  SuccessProvisionDeleted: 'Provision(s) deleted',
  SuccessProvisionRecovered: 'Provision(s) recovered',
  SuccessProvisionRetried: 'Provision(s) retried',
  SuccessLogsFetched: 'Fetched logs',
  SuccessDatastoreDeleted: 'Datastore deleted - #%s',
  SuccessIPAdded: 'IP added %s',
  SuccessNetworkDeleted: 'Network deleted - #%s',
  SuccessSecurityGroupCreated: 'Security Group created - #%s',
  SuccessSecurityGroupUpdated: 'Security Group updated - #%s %s',
  SuccessServiceTemplateCreated: 'Service Template created - #%s %s',
  SuccessServiceTemplateUpdated: 'Service Template updated - #%s %s',
  SuccessServiceTemplateInitiated: 'Service Template initiated - #%s',
  SuccessShowbackCalculated: 'Showback calculated',
  SuccessUserCreated: 'User created - #%s',
  SuccessVDCCreated: 'VDC created - #%s',
  SuccessVDCUpdated: 'VDC updated - #%s %s',
  SuccessVnetCreated: 'Virtual Network created - #%s',
  SuccessVnetUpdated: 'Virtual Network updated - #%s %s',
  SuccessVrTemplateCreated: 'VR Template created - #%s',
  SuccessVrTemplateUpdated: 'VR Template updated - #%s %s',
  SuccessVMGroupCreated: 'VM group created - #%s',
  SuccessVMGroupUpdated: 'VM group updated - #%s %s',
  SuccessVMGroupAssociated:
    'VM Group associated successfully - Virtual machine #%s',
  SuccessVMGroupRemoved: 'VM Group removed successfully - Virtual machine #%s',
  SuccessVMTemplateCreated: 'VM Template created - #%s',
  SuccessVMTemplateUpdated: 'VM Template updated - #%s %s',
  SuccessVMTemplateDiskAttached: 'Disk attached successfully - %s',
  SuccessVMTemplateDiskDetached: 'Disk detached successfully - %s',
  SuccessVMTemplateDiskUpdated: 'Disk updated successfully - %s',
  SuccessVMTemplateNicAttached: 'NIC attached successfully - %s',
  SuccessVMTemplateNicDetached: 'NIC detached successfully - %s',
  SuccessVMTemplateNicUpdated: 'NIC updated successfully - %s',
  SuccessVMTemplateAliasAttached: 'Alias attached successfully - %s',
  SuccessVMTemplateAliasDetached: 'Alias detached successfully - %s',
  SuccessVMTemplateAliasUpdated: 'Alias updated successfully - %s',
  SuccessVMTemplatePciAttached: 'PCI device attached successfully - %s',
  SuccessVMTemplatePciDetached: 'PCI device detached successfully - %s',
  SuccessVMTemplatePciUpdated: 'PCI device updated successfully - %s',
  SuccessVMTemplateScheduleActionCreated:
    'Schedule action created successfully - %s',
  SuccessVMTemplateScheduleActionDeleted:
    'Schedule action deleted successfully - %s',
  SuccessVMTemplateScheduleActionUpdated:
    'Schedule action updated successfully - %s',
  SuccessVNetTemplateCreated: 'Virtual Network Template created - #%s',
  SuccessVNetTemplateUpdated: 'Virtual Network Template updated - #%s %s',

  /* Error messages */
  ErrorCommaSeparatedValues: 'Must match a comma separated values list',
  ErrorDeletingVNet: 'Error deleting Virtual Network: %s',
  ErrorIsOnedRunning: '%s : Is oned running?',
  ErrorExportingData: 'Error exporting data to %s : %s',
  ErrorVmTemplateFetching: 'Error fetching VM templates data: %s',
  ErrorHostFetching: 'Error fetching host data: %s',
  ErrorUserInputAutocompleteFetch: 'Failed to fetch official suggestions',
  ErrorQuotaUpdated: 'Error updating quota for ID %s: %s',
  ErrorQuotaNoValueSpecified: 'No value specified for Resource ID %s',
  ErrorPasswordUpdated: 'Error updating password: %s',
  ErrorAuthDriverUpdated: 'Error updating authentication driver: %s',
  ErrorPublicSSHKeyUpdated: 'Error updating Public SSH Key: %s',
  ErrorPrivateSSHKeyUpdated: 'Error updating Private SSH Key: %s',
  ErrorPassphraseSSHKeyUpdated: 'Error updating SSH Key Passphrase: %s',
  ErrorVmGroupsFetch: 'Failed to fetch vm groups, displaying all VMs',
  ErrorACLCreated: 'Error creating ACL rule',
  ErrorClusterOperation: 'Error performing operation on cluster',
  ErrorGroupCreated: 'Error creating group',
  ErrorMarketplaceCreated: 'Error creating marketplace',
  ErrorProviderCreated: 'Error creating provider',
  ErrorProviderTemplateSelected:
    'The template selected has a bad format. Ask your cloud administrator',
  ErrorShowbackCalculated: 'Error calculating showback: %s',
  ErrorSupportCredentials: 'Error with support credentials',
  ErrorSupportComment: 'Could not send the comment: %s',
  ErrorSupportOAuth: 'Could not connect to Zendesk. Please try again',
  ErrorVMGroupFetch: 'Failed to fetch VM Group data: %s',
  ErrorServiceActionRole: 'Action %s failed on role: %s. Error: %s',
  ErrorProvisionRetried: 'Error retrying Provision',
  ErrorLogsFetch: 'Failed to fetch logs',
  ProvisionType: 'Provision type',

  /* Info messages */
  InfoDisconnected: 'Disconnected',
  InfoEnableOpenNebulaMarketplace: 'Enabled OpenNebula Public marketplace',
  InfoServiceActionRole: 'Starting %s action on role: %s',
  InfoVRTemplateInstantiated: 'VR Template instantiated %s',
  InfoVMTemplateInstantiated: 'VM Template instantiated x%s - %s',
  InfoVNTemplateInstantiated: 'VN Template instantiated - %s',
  InfoHostFlush: 'Flushing host - %s',

  /* Drivers */
  Synchronize: 'Synchronize',
  Source: 'Source',
  Sources: 'Sources',

  /* OneLLM */
  BasicModelConfiguration: 'Basic Model Configuration',
  ModelSourceTooltip:
    'Provider hosting the model. The selected source determines the configuration fields in the next step.',
  ModelSourceConfiguration: '%s Configuration',
  SourceConfiguration: 'Source Configuration',
  BasicDeploymentConfiguration: 'Basic Deployment Configuration',
  DeploymentLocation: 'Deployment Location',
  DeploymentCapacity: 'Deployment Capacity',
  KubernetesManifestConfiguration: 'Kubernetes Manifest Configuration',
  CreateDeployment: 'Create Deployment',
  NoDeploymentsYet: 'No deployments yet',
  NoDeploymentsFound: 'No deployments found',
  AddDeploymentDescription: 'Deploy a registered model on a K8s Cluster.',
  NoOneLlmClusters: 'No K8s Clusters ready for model deployment',
  OneLlmClusterRequirements:
    'None of the K8s Clusters you can access meets the OneLLM deployment requirements. Create a K8s Cluster or prepare an existing one with all of the following:',
  OneLlmClusterRunningRequirement: 'K8s Cluster in RUNNING state.',
  OneLlmClusterMonitorRequirement: 'K8s Cluster monitoring enabled.',
  OneLlmClusterWorkersRequirement:
    'At least one RUNNING worker NodeGroup of family onellm with ready VMs.',
  OneLlmClusterApplicationRequirement:
    'OneLLM Ready application with installation complete and no failed components.',
  Engine: 'Engine',
  Orchestrator: 'Orchestrator',
  DeploymentConfiguration: 'Deployment configuration',
  Manifest: 'Manifest',
  AdvancedConfiguration: 'Advanced Configuration',
  EnableAdvancedYamlConfiguration: 'Enable advanced YAML configuration',
  DeploymentAdvancedDescription:
    'OneLLM uses the settings from the previous steps to generate the Kubernetes manifest for your deployment. You can optionally edit the YAML to enable advanced or custom capabilities.',
  DeploymentManifestWarning:
    'Changing internal names, namespaces or labels may prevent OneLLM from managing this Deployment correctly.',
  DeploymentManifestRequired: 'Generate a non-empty YAML manifest to continue.',
  DeploymentManifestOutdated:
    'The form settings have changed. Open Advanced Configuration and enable advanced YAML configuration to regenerate the manifest.',
  DeploymentPreviewFailed:
    'Could not generate the YAML manifest. Review the previous steps and retry.',
  DeploymentDescriptionTooltip:
    'Describe what this deployment is intended for.',
  DeploymentModelTooltip: 'Registered model to be deployed.',
  DeploymentClusterTooltip:
    'K8s Cluster where the model will be deployed. Only clusters with an OneLLM worker group and OneLLM Ready application installed are shown.',
  DeploymentEngineTooltip: 'Inference engine used to serve the model.',
  DeploymentOrchestratorTooltip:
    'Orchestrator responsible for deploying and managing the model workload.',
  DeploymentCpuTooltip: 'Number of CPU cores allocated to the model workload.',
  DeploymentGpuTooltip: 'Number of GPUs allocated to the model workload.',
  DeploymentInputsUnavailable:
    'Engine and orchestrator inputs are required to continue.',
  SuccessDeploymentStarted: 'Deployment has started',
  DeploymentDeleteConfirmation:
    'Delete the selected deployments and start cleaning up their serving resources?',
  DeploymentRecoverDescription:
    'Choose a recovery action for the following resources.',
  DeploymentCreationLogs:
    'The model deployment is being created. Follow its status and logs here, or continue in the background.',
  SuccessDeploymentRetried: 'Deployment retry started',
  ErrorDeploymentRetry: 'Error retrying deployment',
  DeploymentRecoverRetryTooltip:
    'Retry the last failed deployment or cleanup operation.',
  DeploymentRecoverSuccessTooltip:
    'Resolve the current deployment operation as successful.',
  DeploymentRecoverFailureTooltip:
    'Resolve the current deployment operation as failed.',
  DeploymentRecoverDeleteDbTooltip:
    'Remove the deployment record from the OpenNebula database and abandon its current operation. Kubernetes resources are left untouched.',
  MemoryQuantity:
    'Enter a positive Kubernetes memory quantity, for example 8Gi.',
  DeploymentMemoryTooltip: 'Memory allocated to the model workload.',
  Model: 'Model',
  GPU: 'GPU',
  Models: 'Models',
  CreateModel: 'Create Model',
  NoModelsYet: 'No models yet',
  AddModelForDeployment:
    'Create a model to make it available for a deployment.',
  NoModelsFound: 'No models found',
  TryDifferentSearch: 'Try a different search or adjust your filters.',
  ModelSourceInputsUnavailable:
    'Unable to load the selected source inputs. Select a source or retry.',
  SuccessModelCreated: 'Model successfully added',
  Deployments: 'Deployments',
  Repository: 'Repository',
  Revision: 'Revision',
  Publisher: 'Publisher',

  /* Connection Values */
  ConnectionValues: 'Connection Values',
  access_key: 'Access Key',
  auth_token: 'Auth Token',
  i3dnet_api_key: 'i3D.net API Key',
  project_id: 'Project ID',
  region: 'Region',
  secret_key: 'Secret Key',
  zone: 'Zone',

  /* Provision User Inputs */
  cidr_block: 'CIDR Block',
  dns: 'Primary DNS',
  gateway: 'Gateway',
  instance_disk_size: 'Disk instance size',
  instance_os_name: 'Instance OS name',
  instance_type: 'Instance Type',
  ip: 'IP Address',
  network_address: 'Network Address',
  network_mask: 'Network Mask',
  nfs_export: 'NFS Export Directory',
  nfs_mount_path: 'NFS Mount Path',
  nfs_server: 'NFS Server',
  oneform_hosts: 'Number of Hosts',
  oneform_public_ips: 'Number of Public IPs',
  oneform_onprem_hosts: 'Onprem Hosts',
  size: 'Network Size',
  phydev_name: 'Physical interface',

  /* Log viewer */
  Logs: 'Logs',
  'logs.level': 'Level',
  RunBackground: 'Run in background',

  LearnMore: 'Learn more',

  VirtioFS: 'VirtioFS',

  /* Kubernetes */
  Tags: 'Tags',
  ControlPlane: 'Control Plane',
  ControlPlanes: 'Control Planes',
  Nodes: 'Nodes',
  Family: 'Family',
  Flavour: 'Flavour',
  Flavours: 'Flavours',
  PublicNetwork: 'Public Network',
  PrivateNetwork: 'Private Network',
  WorkerNodes: 'Worker Nodes',
  NodeGroups: 'Node Groups',
  Events: 'Events',
  Replicas: 'Replicas',
  TotalReplicas: 'Total Replicas',
  KubernetesVersion: 'K8s version',
  KubernetesClusters: 'K8s Clusters',
  K8SCluster: 'K8s Cluster',
  ClusterRouter: 'Cluster Router',
  CreateK8sCluster: 'Create K8s Cluster',
  SuccessK8sClusterCreated: 'K8s Cluster created - #%s',
  ErrorK8sClusterOperation: 'Error performing operation on K8s Cluster',
  Upgrade: 'Upgrade',
  UpgradeK8sCluster: 'Upgrade K8s Cluster',
  CreationTime: 'Creation Time',
  WarningDeleteOneKsCluster:
    'Deleting this K8s Cluster will permanently destroy all associated resources including node groups, workloads, persistent volumes, and configurations. This action is irreversible.',
  WarningScalingOneKsCluster:
    'Changes will trigger a rolling update. Existing pods will be rescheduled to new nodes.',
  AddNodeGroup: 'Add Node Group',
  CreateNodeGroup: 'Create Node Group',
  DeleteNodeGroup: 'Delete Node Group',
  ResizeNodeGroup: 'Resize Node Group',
  EditNodeGroup: 'Edit Node Group',
  OneKsRecoverConfirmation:
    'Choose a recovery action for the following resources.',
  RecoverNodeGroup: 'Recover Node Group',
  VmIds: 'VM IDs',
  NoNodeGroups: 'No Node Groups',
  NoNodeGroupsDescription:
    'This K8s Cluster does not currently have any Node Groups.',
  NoNodeGroupsUntilClusterRunning:
    'This K8s Cluster does not currently have any Node Groups. Node Groups can be added once the K8s Cluster is running.',
  NoNodeGroupSelected: 'No Node Group selected',
  SelectNodeGroupConcept: 'Select a Node Group to view its virtual machines.',
  SelectPublicVirtualNetworks: 'Select a public virtual network',
  SelectPrivateVirtualNetworks: 'Select a private virtual network',
  'oneks.form.create.general.help.paragraph':
    'Please, provide the general information for the K8s Cluster. Define a name and optionally add a description.',
  'oneks.form.create.public.help.paragraph':
    'Please, select one virtual network in the virtual networks table. The public network acts as a gateway to the Internet and provides external connectivity for the K8s Cluster.',
  'oneks.form.create.private.help.paragraph':
    'Please, select one virtual network in the virtual networks table. This network provides isolation from the public Internet and is used for internal communication between K8s Cluster nodes.',
  'oneks.form.create.family.help.paragraph':
    'Please, select a K8s Cluster family. The family defines the purpose of the control plane and its overall configuration for this K8s Cluster.',
  'oneks.form.create.family.error':
    'Select one family configuration to continue.',
  'oneks.form.create.flavour.help.parapraph':
    'Please, select a flavour. The flavour defines the specific configuration that will be used to deploy the control plane nodes for this K8s Cluster.',
  'oneks.form.create.flavours.error':
    'Select one flavour configuration to continue.',
  'oneks.form.create.userinputs.help.paragraph':
    'This section shows the resources and settings used to deploy the control plane nodes in the K8s Cluster.',
  'oneks.form.create.kubernetes_version.info':
    'Select one kubernetes version to continue.',
  'oneks.form.upgrade.kubernetes_version.help':
    'Select a Kubernetes version to upgrade the K8s Cluster. The selected version must be higher than the current version, downgrades are not supported.',
  'oneks.form.upgrade.kubernetes_version.up_to_date':
    'This K8s Cluster is already updated to the highest supported Kubernetes version: %s.',
  'oneks.logs.create.logs':
    'Your K8s Cluster will appear in the K8s Clusters list with "Creating" status. The control plane nodes will be provisioned according to the selected flavour. This process typically takes 5–10 minutes.',
  'oneks.form.create_nodegroup.general.help.paragraph':
    'Please, provide the general information for the NodeGroup. Define a name and optionally add a description to help identify and manage this group of worker nodes later.',
  'oneks.form.create_nodegroup.userinputs.help.paragraph':
    'This section shows the resources and settings used to deploy the worker nodes in this NodeGroup.',
  'oneks.form.create_nodegroup.family.help.paragraph':
    'Please, select a NodeGroup family. The family defines the purpose of the worker nodes and their configuration for this NodeGroup.',
  'oneks.form.create_nodegroup.flavour.help.paragraph':
    'Please, select a flavour. The flavour defines the specific configuration that will be used to deploy the worker nodes in this NodeGroup.',
  KubeconfigNotAvailableYet: 'Kubeconfig not available yet',
  'oneks.tab.info.kubeconfig.help.paragraph':
    'The K8s Cluster must be running to display the kubeconfig.',
  'oneks.tab.info.nodegroups.help.paragraph':
    'The K8s Cluster must be running to display the Node Groups.',
  SuccessNodeGroupCreated: 'Node group created',
  ErrorNodeGroupCreation: 'Error creating node group: %s',
  SuccessNodeGroupDeleted: 'Node group deleted',
  ErrorNodeGroupDeletion: 'Error deleting node group',
  SuccessNodeGroupScaled: 'Node group scaled',
  ErrorNodeGroupScaling: 'Error scaling node group',
  CreatingNodeGroupCluster: 'Creating node group K8s Cluster',
  AddingNodeGroupCluster: 'Adding node group K8s Cluster',
  ScalingNodeGroupCluster: 'Scaling node group K8s Cluster',
  RecoverSeveralOneKsClusters: 'Recover several K8s Clusters',
  SuccessOneKsRetried: 'K8s Cluster retried',
  ErrorOneKsRetried: 'Error retrying K8s Cluster',
  SuccessNodeGroupRecovered: 'Node group recovered',
  ErrorNodeGroupRecovery: 'Error recovering node group',
  SuccessUpdateNodeGroup: 'Node group updated',
  ErrorUpdateNodeGroup: 'Error updating node group',

  /* OneKs states */
  BOOTSTRAPPING: 'Bootstrapping',
  BOOTSTRAPPING_FAILURE: 'Bootstrapping Failure',
  PROVISIONING: 'Provisioning',
  PROVISIONING_FAILURE: 'Provisioning Failure',
  UPGRADING: 'Upgrading',
  UPGRADING_FAILURE: 'Upgrading Failure',
  INSTALLING_APPLICATION: 'Installing application',
  INSTALLING_APPLICATION_FAILURE: 'Installing application failure',
  DELETING_APPLICATION: 'Deleting application',
  DELETING_APPLICATION_FAILURE: 'Deleting application failure',
  WARNING: 'Warning',

  /* OneLLM deployment states */
  DEPLOYING: 'Deploying',
  DEPLOYING_FAILURE: 'Deployment failure',
  DELETING: 'Deleting',
  DELETING_FAILURE: 'Deletion failure',

  /* User Inputs kubernetes */
  count: 'Count',
  cpu: 'CPU',
  vcpu: 'Virtual CPU',
  memory: 'Memory',
  disk_size: 'Disk Size',

  /* VM states */
  INIT: 'Init',
  PENDING: 'Pending',
  READY: 'Ready',
  ACTIVE: 'Active',
  ENABLED: 'Enabled',
  DISABLED: 'Disabled',
  USED: 'Used',
  STOPPED: 'Stopped',
  SUSPENDED: 'Suspended',
  DONE: 'Done',
  FAILED: 'Failed',
  UNDEPLOYED: 'Undeployed',
  CLONING: 'Cloning',
  CLONING_FAILURE: 'Cloning failure',
  LCM_INIT: 'LCM init',
  PROLOG: 'Prolog',
  BOOT: 'Boot',
  RUNNING: 'Running',
  SAVE_STOP: 'Save stop',
  SAVE_SUSPEND: 'Save suspend',
  SAVE_MIGRATE: 'Save migrate',
  PROLOG_MIGRATE: 'Prolog migrate',
  PROLOG_RESUME: 'Prolog resume',
  EPILOG_STOP: 'Epilog stop',
  EPILOG: 'Epilog',
  SHUTDOWN: 'Shutdown',
  CANCEL: 'Cancel',
  FAILURE: 'Failure',
  ERROR: 'Error',
  CLEANUP_RESUBMIT: 'Cleanup resubmit',
  UNKNOWN: 'Unknown',
  HOTPLUG: 'Hotplug',
  SHUTDOWN_POWEROFF: 'Shutdown power off',
  BOOT_UNKNOWN: 'Boot unknown',
  BOOT_POWEROFF: 'Boot power off',
  BOOT_SUSPENDED: 'Boot suspended',
  BOOT_STOPPED: 'Boot stopped',
  CLEANUP_DELETE: 'Cleanup delete',
  HOTPLUG_SNAPSHOT: 'Hotplug snapshot',
  HOTPLUG_NIC: 'Hotplug NIC',
  HOTPLUG_SAVEAS: 'Hotplug save as',
  HOTPLUG_SAVEAS_POWEROFF: 'Hotplug save as power off',
  HOTPLUG_SAVEAS_SUSPENDED: 'Hotplug save as suspended',
  SHUTDOWN_UNDEPLOY: 'Shutdown undeploy',
  EPILOG_UNDEPLOY: 'Epilog undeploy',
  PROLOG_UNDEPLOY: 'Prolog undeploy',
  BOOT_UNDEPLOY: 'Boot undeploy',
  HOTPLUG_PROLOG_POWEROFF: 'Hotplug prolog power off',
  HOTPLUG_EPILOG_POWEROFF: 'Hotplug epilog power off',
  BOOT_MIGRATE: 'Boot migrate',
  BOOT_FAILURE: 'Boot failure',
  BOOT_MIGRATE_FAILURE: 'Boot migrate failure',
  PROLOG_MIGRATE_FAILURE: 'Prolog migrate failure',
  PROLOG_FAILURE: 'Prolog failure',
  EPILOG_FAILURE: 'Epilog failure',
  EPILOG_STOP_FAILURE: 'Epilog stop failure',
  EPILOG_UNDEPLOY_FAILURE: 'Epilog undeploy failure',
  PROLOG_MIGRATE_POWEROFF: 'Prolog migrate power off',
  PROLOG_MIGRATE_POWEROFF_FAILURE: 'Prolog migrate power off failure',
  PROLOG_MIGRATE_SUSPEND: 'Prolog migrate suspend',
  PROLOG_MIGRATE_SUSPEND_FAILURE: 'Prolog migrate suspend failure',
  BOOT_UNDEPLOY_FAILURE: 'Boot undeploy failure',
  BOOT_STOPPED_FAILURE: 'Boot stopped failure',
  PROLOG_RESUME_FAILURE: 'Prolog resume failure',
  PROLOG_UNDEPLOY_FAILURE: 'Prolog undeploy failure',
  DISK_SNAPSHOT_POWEROFF: 'Disk snapshot power off',
  DISK_SNAPSHOT_REVERT_POWEROFF: 'Disk snapshot revert power off',
  DISK_SNAPSHOT_DELETE_POWEROFF: 'Disk snapshot delete power off',
  DISK_SNAPSHOT_SUSPENDED: 'Disk snapshot suspended',
  DISK_SNAPSHOT_REVERT_SUSPENDED: 'Disk snapshot revert suspended',
  DISK_SNAPSHOT_DELETE_SUSPENDED: 'Disk snapshot delete suspended',
  DISK_SNAPSHOT: 'Disk snapshot',
  PROLOG_MIGRATE_UNKNOWN: 'Prolog migrate unknown',
  PROLOG_MIGRATE_UNKNOWN_FAILURE: 'Prolog migrate unknown failure',
  DISK_RESIZE: 'Disk resize',
  DISK_RESIZE_POWEROFF: 'Disk resize power off',
  DISK_RESIZE_UNDEPLOYED: 'Disk resize undeployed',
  HOTPLUG_NIC_POWEROFF: 'Hotplug NIC power off',
  HOTPLUG_RESIZE: 'Hotplug resize',
  HOTPLUG_SAVEAS_UNDEPLOYED: 'Hotplug save as undeployed',
  HOTPLUG_SAVEAS_STOPPED: 'Hotplug save as stopped',
  BACKUP_POWEROFF: 'Backup power off',
  // Oneform Provision aka Cloud Cluster
  PLANNING: 'Planning',
  APPLYING: 'Applying',
  CONFIGURING_PROVISION: 'Configuring Provision',
  SCALING: 'Scaling',
  DEPROVISIONING_ONE: 'Deprovisioning ONE resources',
  DEPROVISIONING: 'Deprovisioning',
  INIT_FAILURE: 'Init failure',
  PLANNING_FAILURE: 'Planning failure',
  APPLYING_FAILURE: 'Applying failure',
  CONFIGURING_PROVISION_FAILURE: 'Configuring Provision failure',
  SCALING_FAILURE: 'Scaling failure',
  DEPROVISIONING_ONE_FAILURE: 'Deprovisioning ONE failure',
  DEPROVISIONING_FAILURE: 'Deprovisioning failure',
  DONE_FAILURE: 'Done failure',
  CharCount: 'Character count',
}
