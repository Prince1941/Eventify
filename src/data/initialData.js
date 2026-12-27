export const DEPARTMENT_OPTIONS = [
  'Computer Science and Engineering',
  'Information Science and Engineering',
  'Artificial Intelligence and Machine Learning',
  'Electronics and Communication Engineering',
  'Electrical and Electronics Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Other',
];

export const ACADEMIC_YEAR_OPTIONS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'Other',
];

export const PARTICIPANT_FIELD_OPTIONS = [
  { key: 'name', label: 'Full Name' },
  { key: 'email', label: 'Email Address' },
  { key: 'phone', label: 'Phone Number' },
  { key: 'college', label: 'College Name' },
  { key: 'department', label: 'Department' },
  { key: 'academicYear', label: 'Academic Year' },
  { key: 'usn', label: 'USN / Student ID' },
];

export const DEFAULT_REQUIRED_FIELDS = PARTICIPANT_FIELD_OPTIONS.map(
  (field) => field.key
);

// Demo user accounts for Eventify authentication
// Note: In a production app, passwords and auth would be handled by a backend server.
export const DEMO_USERS = [
  {
    id: 'usr-student-1',
    name: 'Aarav Sharma',
    email: 'student@eventify.com',
    password: 'student123',
    role: 'student',
    department: 'Computer Science and Engineering',
    year: '3rd Year',
    phone: '9876543210',
    usn: '1TD24CS001',
    college: 'Eventify Institute of Technology',
  },
  {
    id: 'usr-admin-1',
    name: 'Dr. Meera Nair',
    email: 'admin@eventify.com',
    password: 'admin123',
    role: 'admin',
    department: 'Student Affairs',
    title: 'Event Coordinator',
  },
];

// Initial sample college events with registration configuration
export const INITIAL_EVENTS = [
  {
    id: 'evt-101',
    title: 'HackSprint 2026: 24-Hour College Hackathon',
    category: 'Technical',
    date: '2026-03-18',
    time: '09:00 AM',
    venue: 'Main Innovation Auditorium',
    organizer: 'ACM Student Chapter',
    capacity: 120,
    registeredCount: 84,
    status: 'Upcoming',
    registrationType: 'team',
    minTeamSize: 2,
    maxTeamSize: 4,
    requireTeamName: true,
    requireTeamLeader: true,
    registrationDeadline: '2026-03-16',
    requiredFields: DEFAULT_REQUIRED_FIELDS,
    allowMultipleTeams: false,
    registrationInstructions:
      'Form a team of 2 to 4 students. Bring your college ID card and laptop for check-in.',
    description:
      'Collaborate in teams of up to 4 to build innovative software prototypes addressing campus and sustainability challenges.',
  },
  {
    id: 'evt-102',
    title: 'Aura Cultural Night & Band Showcase',
    category: 'Cultural',
    date: '2026-03-25',
    time: '06:00 PM',
    venue: 'Open Air Amphitheatre',
    organizer: 'Cultural Arts Council',
    capacity: 300,
    registeredCount: 215,
    status: 'Upcoming',
    registrationType: 'both',
    minTeamSize: 2,
    maxTeamSize: 6,
    requireTeamName: true,
    requireTeamLeader: true,
    registrationDeadline: '2026-03-23',
    requiredFields: DEFAULT_REQUIRED_FIELDS,
    allowMultipleTeams: false,
    registrationInstructions:
      'Register individually for solo acts or as a team (2–6 members) for group bands and dance showcases.',
    description:
      'An evening of live student bands, classical fusion dance performances, and stage theatre celebrating campus talent.',
  },
  {
    id: 'evt-103',
    title: 'Hands-on Workshop: Full-Stack AI Web Apps',
    category: 'Workshop',
    date: '2026-04-02',
    time: '02:00 PM',
    venue: 'CS Seminar Hall B-204',
    organizer: 'Google Developer Student Club',
    capacity: 60,
    registeredCount: 47,
    status: 'Upcoming',
    registrationType: 'individual',
    minTeamSize: 1,
    maxTeamSize: 1,
    requireTeamName: false,
    requireTeamLeader: true,
    registrationDeadline: '2026-03-31',
    requiredFields: DEFAULT_REQUIRED_FIELDS,
    allowMultipleTeams: false,
    registrationInstructions:
      'Individual registration only. Please carry your laptop with Node.js pre-installed.',
    description:
      'Learn how to design, build, and deploy modern React applications powered by REST APIs and generative AI tools.',
  },
  {
    id: 'evt-104',
    title: 'Inter-Departmental Badminton & Table Tennis Open',
    category: 'Sports',
    date: '2026-04-10',
    time: '08:30 AM',
    venue: 'Indoor Sports Complex',
    organizer: 'College Sports Committee',
    capacity: 80,
    registeredCount: 52,
    status: 'Upcoming',
    registrationType: 'both',
    minTeamSize: 2,
    maxTeamSize: 2,
    requireTeamName: true,
    requireTeamLeader: true,
    registrationDeadline: '2026-04-08',
    requiredFields: DEFAULT_REQUIRED_FIELDS,
    allowMultipleTeams: false,
    registrationInstructions:
      'Choose Individual for Singles or Team (2 members) for Doubles.',
    description:
      'Annual knockout tournament open to all undergraduate and postgraduate students across engineering and science departments.',
  },
  {
    id: 'evt-105',
    title: 'Startup Founders Fireside Chat & Pitch Deck Clinic',
    category: 'Seminar',
    date: '2026-04-16',
    time: '11:00 AM',
    venue: 'Management Block Seminar Room',
    organizer: 'Entrepreneurship Cell (E-Cell)',
    capacity: 100,
    registeredCount: 68,
    status: 'Upcoming',
    registrationType: 'individual',
    minTeamSize: 1,
    maxTeamSize: 1,
    requireTeamName: false,
    requireTeamLeader: true,
    registrationDeadline: '2026-04-14',
    requiredFields: DEFAULT_REQUIRED_FIELDS,
    allowMultipleTeams: false,
    registrationInstructions:
      'Individual entry pass. Bring questions for the Q&A session.',
    description:
      'Alumni founders share practical lessons on validating ideas, building MVPs in college, and pitching to early-stage investors.',
  },
];

// Sample initial registration for the demo student (structured team registration)
export const INITIAL_REGISTRATIONS = [
  {
    id: 'REG-2026-1001',
    eventId: 'evt-101',
    registrationType: 'team',
    teamName: 'Code Warriors',
    teamDescription: 'Building an AI campus sustainability tracker.',
    teamLeader: {
      name: 'Aarav Sharma',
      email: 'student@eventify.com',
      phone: '9876543210',
      usn: '1TD24CS001',
      department: 'Computer Science and Engineering',
      academicYear: '3rd Year',
      college: 'Eventify Institute of Technology',
    },
    members: [
      {
        name: 'Diya Patel',
        email: 'diya.patel@eventify.com',
        phone: '9876501234',
        usn: '1TD24CS014',
        department: 'Artificial Intelligence and Machine Learning',
        academicYear: '3rd Year',
        college: 'Eventify Institute of Technology',
      },
    ],
    participantCount: 2,
    status: 'approved',
    submittedByUserId: 'usr-student-1',
    submittedByEmail: 'student@eventify.com',
    studentId: 'usr-student-1',
    studentName: 'Aarav Sharma',
    studentEmail: 'student@eventify.com',
    userEmail: 'student@eventify.com',
    registeredAt: '2026-03-01T10:30:00.000Z',
    updatedAt: '2026-03-01T10:30:00.000Z',
  },
];
