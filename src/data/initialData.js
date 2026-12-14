import culturalImg from '../assets/events/cultural.jpg';
import hackathonImg from '../assets/events/hackathon.jpg';
import seminarImg from '../assets/events/seminar.jpg';
import sportsImg from '../assets/events/sports.jpg';
import workshopImg from '../assets/events/workshop.jpg';

export const CATEGORY_IMAGES = {
  Technical: hackathonImg,
  Cultural: culturalImg,
  Workshop: workshopImg,
  Sports: sportsImg,
  Seminar: seminarImg,
};

// Demo user accounts for Eventify authentication
// Note: In a production app, passwords and auth would be handled by a backend server.
export const DEMO_USERS = [
  {
    id: 'usr-student-1',
    name: 'Aarav Sharma',
    email: 'student@eventify.com',
    password: 'student123',
    role: 'student',
    department: 'Computer Science',
    year: '3rd Year',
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

// Initial sample college events for testing and demonstration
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
    image: hackathonImg,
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
    image: culturalImg,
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
    image: workshopImg,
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
    image: sportsImg,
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
    image: seminarImg,
    description:
      'Alumni founders share practical lessons on validating ideas, building MVPs in college, and pitching to early-stage investors.',
  },
];

// Sample initial registrations for the demo student
export const INITIAL_REGISTRATIONS = [
  {
    id: 'reg-1',
    eventId: 'evt-101',
    userEmail: 'student@eventify.com',
    registeredAt: '2026-03-01T10:30:00.000Z',
  },
];

// Initial activity items for dashboards and notification popover
export const INITIAL_ACTIVITIES = [
  {
    id: 'act-1',
    type: 'registration',
    message: 'Confirmed seat for HackSprint 2026: 24-Hour College Hackathon',
    timeLabel: '2 hours ago',
  },
  {
    id: 'act-2',
    type: 'event',
    message: 'New event published: Startup Founders Fireside Chat',
    timeLabel: 'Yesterday',
  },
  {
    id: 'act-3',
    type: 'update',
    message: 'Aura Cultural Night reached 72% seat capacity',
    timeLabel: '2 days ago',
  },
];
