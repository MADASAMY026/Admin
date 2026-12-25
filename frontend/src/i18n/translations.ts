export type AppLanguage = 'en' | 'ta';

export interface TranslationStrings {
  adminPortal: string;
  portalSubtitle: string;
  verificationPortal: string;
  staffTrackers: string;
  domainHead: string;
  overview: string;
  backToOverview: string;
  exportPdf: string;
  searchPlaceholder: string;
  allStatus: string;
  pendingVerification: string;
  verified: string;
  totalVerifications: string;
  notVerified: string;
  acrossDepartments: string;
  tasksInDepartment: string;
  allTasksVerified: string;
  remaining: string;
  awaitingStaffSubmissions: string;
  pending: string;
  allCaughtUp: string;
  actionPending: string;
  department: string;
  taskCompletedList: string;
  allVerified: string;
  submitted: string;
  verifyAll: string;
  verify: string;
  completedPendingVerification: string;
  noCompletedTasksYet: string;
  noMatchingTasks: string;
  resetFilters: string;
  filterByStatus: string;
  selectLanguage: string;

  // Staff Tracker
  totalTasks: string;
  completed: string;
  notCompleted: string;
  completionProgress: string;
  verificationProgress: string;
  activeTasks: string;
  addTask: string;
  listName: string;
  completedAndVerified: string;
  backToActiveTasks: string;
  goToActiveTasks: string;
  allSections: string;
  searchCompletedTasks: string;
  noCompletedVerifiedYet: string;
  noMatchingCompletedTasks: string;
  filterBySection: string;
  completionStatus: string;
  awaitingCompletion: string;
  removeTask: string;
  quickAssign: string;
  assign: string;
  selectAvailableTask: string;
  allPresetsAdded: string;
  addCustomTask: string;
  listNameLabel: string;
  taskListNameLabel: string;
  customTaskNameLabel: string;
  customTaskPlaceholder: string;
  enterTaskNameError: string;
  cancel: string;
  add: string;
  save: string;
  scholarshipPeak: string;
  autoSavedFooter: string;
}

export const TRANSLATIONS: Record<AppLanguage, TranslationStrings> = {
  en: {
    adminPortal: 'Admin Portal',
    portalSubtitle: 'Verification & Staff Trackers',
    verificationPortal: 'Verification Portal',
    staffTrackers: 'Staff Trackers',
    domainHead: 'Domain Head',
    overview: 'Overview',
    backToOverview: 'Back to Overview',
    exportPdf: 'Export PDF',
    searchPlaceholder: 'Search tasks or responsibilities...',
    allStatus: 'All status',
    pendingVerification: 'Pending Verification',
    verified: 'Verified',
    totalVerifications: 'Total Verifications',
    notVerified: 'Not Verified',
    acrossDepartments: 'departments',
    tasksInDepartment: 'tasks in department',
    allTasksVerified: 'All tasks verified!',
    remaining: 'remaining',
    awaitingStaffSubmissions: 'Awaiting staff submissions',
    pending: 'pending',
    allCaughtUp: 'All caught up',
    actionPending: 'Action pending',
    department: 'Department',
    taskCompletedList: 'Task Completed List',
    allVerified: 'All Verified',
    submitted: 'Submitted',
    verifyAll: 'Verify All',
    verify: 'Verify',
    completedPendingVerification: 'Completed – Pending Verification',
    noCompletedTasksYet: 'No completed tasks submitted yet',
    noMatchingTasks: 'No matching tasks found',
    resetFilters: 'Reset filters',
    filterByStatus: 'Filter by Verification Status',
    selectLanguage: 'Select Language',

    totalTasks: 'Total Tasks',
    completed: 'Completed',
    notCompleted: 'Not Completed',
    completionProgress: 'Completion Progress',
    verificationProgress: 'Verification Progress',
    activeTasks: 'Active Tasks',
    addTask: 'Add Task',
    listName: 'LIST NAME',
    completedAndVerified: 'Completed & Verified',
    backToActiveTasks: '← Back to Active Tasks',
    goToActiveTasks: '← Go to Active Tasks',
    allSections: 'All Sections',
    searchCompletedTasks: 'Search completed tasks...',
    noCompletedVerifiedYet: 'No completed & verified tasks yet',
    noMatchingCompletedTasks: 'No matching completed tasks',
    filterBySection: 'Filter by Section',
    completionStatus: 'Completion Status',
    awaitingCompletion: 'Awaiting Completion',
    removeTask: 'Remove task',
    quickAssign: 'Quick assign:',
    assign: 'Assign',
    selectAvailableTask: 'Select an available task',
    allPresetsAdded: 'All preset tasks added',
    addCustomTask: '+ Add custom task...',
    listNameLabel: 'List Name',
    taskListNameLabel: 'Task List Name',
    customTaskNameLabel: 'Custom task name',
    customTaskPlaceholder: 'Type custom task name...',
    enterTaskNameError: 'Please enter a task name.',
    cancel: 'Cancel',
    add: 'Add',
    save: 'Save',
    scholarshipPeak: 'Scholarship Peak',
    autoSavedFooter: 'All changes are saved automatically',
  },
  ta: {
    adminPortal: 'நிர்வாக தளம்',
    portalSubtitle: 'சரிபார்ப்பு & பணியாளர் கண்காணிப்பு',
    verificationPortal: 'சரிபார்ப்பு தளம்',
    staffTrackers: 'பணியாளர் பிரிவுகள்',
    domainHead: 'துறைத் தலைவர்',
    overview: 'மேலோட்டம்',
    backToOverview: 'மேலோட்டத்திற்குத் திரும்பு',
    exportPdf: 'PDF ஏற்றுமதி',
    searchPlaceholder: 'பணிகள் அல்லது பொறுப்புகளைத் தேடு...',
    allStatus: 'அனைத்து நிலைகளும்',
    pendingVerification: 'சரிபார்ப்பு நிலுவையில்',
    verified: 'சரிபார்க்கப்பட்டது',
    totalVerifications: 'மொத்த சரிபார்ப்புகள்',
    notVerified: 'சரிபார்க்கப்படாதவை',
    acrossDepartments: 'துறைகளில்',
    tasksInDepartment: 'பணிகள் துறையில்',
    allTasksVerified: 'அனைத்துப் பணிகளும் சரிபார்க்கப்பட்டன!',
    remaining: 'மீதமுள்ளது',
    awaitingStaffSubmissions: 'பணியாளர் சமர்ப்பிப்புக்காக காத்திருக்கிறது',
    pending: 'நிலுவை',
    allCaughtUp: 'அனைத்தும் முடிந்தது',
    actionPending: 'நடவடிக்கை நிலுவையில்',
    department: 'துறை',
    taskCompletedList: 'முடிக்கப்பட்ட பணிகள் பட்டியல்',
    allVerified: 'அனைத்தும் சரிபார்க்கப்பட்டது',
    submitted: 'சமர்ப்பிக்கப்பட்டது',
    verifyAll: 'அனைத்தையும் சரிபார்',
    verify: 'சரிபார்',
    completedPendingVerification: 'முடிந்தது – சரிபார்ப்பு நிலுவையில்',
    noCompletedTasksYet: 'முடிக்கப்பட்ட பணிகள் எதுவும் இல்லை',
    noMatchingTasks: 'பொருந்தும் பணிகள் இல்லை',
    resetFilters: 'வடிகட்டியை மீட்டமை',
    filterByStatus: 'சரிபார்ப்பு நிலையைத் தேர்ந்தெடுக்கவும்',
    selectLanguage: 'மொழியைத் தேர்ந்தெடுக்கவும்',

    totalTasks: 'மொத்த பணிகள்',
    completed: 'முடிக்கப்பட்டது',
    notCompleted: 'முடிக்கப்படாதது',
    completionProgress: 'முடிவு முன்னேற்றம்',
    verificationProgress: 'சரிபார்ப்பு முன்னேற்றம்',
    activeTasks: 'செயலில் உள்ள பணிகள்',
    addTask: 'பணி சேர்',
    listName: 'பட்டியல் பெயர்',
    completedAndVerified: 'முடிக்கப்பட்டு சரிபார்க்கப்பட்டவை',
    backToActiveTasks: '← செயலில் உள்ள பணிகளுக்குத் திரும்பு',
    goToActiveTasks: '← செயலில் உள்ள பணிகளுக்குச் செல்',
    allSections: 'அனைத்துப் பிரிவுகளும்',
    searchCompletedTasks: 'முடிக்கப்பட்ட பணிகளைத் தேடு...',
    noCompletedVerifiedYet: 'முடிக்கப்பட்டு சரிபார்க்கப்பட்ட பணிகள் இல்லை',
    noMatchingCompletedTasks: 'பொருந்தும் முடிக்கப்பட்ட பணிகள் இல்லை',
    filterBySection: 'பிரிவைத் தேர்ந்தெடுக்கவும்',
    completionStatus: 'முடிவு நிலை',
    awaitingCompletion: 'முடிப்பதற்காகக் காத்திருக்கிறது',
    removeTask: 'பணியை நீக்கு',
    quickAssign: 'விரைவு ஒதுக்கீடு:',
    assign: 'ஒதுக்கு',
    selectAvailableTask: 'கிடைக்கும் பணியைத் தேர்ந்தெடுக்கவும்',
    allPresetsAdded: 'அனைத்துப் பணிகளும் சேர்க்கப்பட்டன',
    addCustomTask: '+ புதிய தனிப்பயன் பணி சேர்...',
    listNameLabel: 'பட்டியல் பெயர்',
    taskListNameLabel: 'பணிப் பட்டியல் பெயர்',
    customTaskNameLabel: 'தனிப்பயன் பணி பெயர்',
    customTaskPlaceholder: 'பணியின் பெயரை உள்ளிடவும்...',
    enterTaskNameError: 'தயவுசெய்து பணியின் பெயரை உள்ளிடவும்.',
    cancel: 'ரத்து செய்',
    add: 'சேர்',
    save: 'சேமி',
    scholarshipPeak: 'உதவித்தொகை உச்ச காலம்',
    autoSavedFooter: 'அனைத்து மாற்றங்களும் தானாகவே சேமிக்கப்படும்',
  },
};
