import {
  educationSchema,
  experienceSchema,
  loginSchema,
  registerSchema,
} from '../utils/validators';

const account = {
  first_name: 'Sara',
  last_name: 'Tesfaye',
  email: ' sara@example.com ',
  phone: '',
  password: 'correct-horse',
  role: 'job_seeker',
};

describe('registering', () => {
  it('accepts a complete form and trims it', () => {
    expect(registerSchema.parse(account).email).toBe('sara@example.com');
  });

  it.each(['0911234567', '0911 23 45 67', '+251911234567', '251711234567', '+14155552671', ''])(
    'accepts the phone number "%s"',
    (phone) => expect(registerSchema.safeParse({ ...account, phone }).success).toBe(true),
  );

  it.each(['12345', '0811234567', '+25191123456', 'call me'])(
    'refuses the phone number "%s"',
    (phone) => expect(registerSchema.safeParse({ ...account, phone }).success).toBe(false),
  );

  it('refuses short passwords, and ones that the API cannot store', () => {
    const accepts = (password: string) => registerSchema.safeParse({ ...account, password }).success;
    expect(accepts('short')).toBe(false);
    expect(accepts('a'.repeat(72))).toBe(true);
    expect(accepts('a'.repeat(73))).toBe(false);
    // Three bytes for each Amharic letter.
    expect(accepts('ሰ'.repeat(25))).toBe(false);
  });

  it('never offers the administrator role', () => {
    expect(registerSchema.safeParse({ ...account, role: 'admin' }).success).toBe(false);
  });
});

it('lets people sign in with an old, short password', () => {
  expect(loginSchema.safeParse({ email: 'a@b.et', password: 'old' }).success).toBe(true);
});

describe('dates in the profile', () => {
  const school = { institution: 'AAU', degree: 'BA', field_of_study: '' };
  const job = {
    job_title: 'Clerk',
    company: 'Abay',
    location: '',
    start_month: '03',
    start_year: '2020',
    is_current: false,
    end_month: '02',
    end_year: '2021',
    description: '',
  };
  const problems = (changes: object) =>
    experienceSchema.safeParse({ ...job, ...changes }).error?.issues.map((i) => i.path[0]) ?? [];

  it('keeps school years in order, and optional', () => {
    const accepts = (start_year: string, end_year: string) =>
      educationSchema.safeParse({ ...school, start_year, end_year }).success;
    expect(accepts('2018', '2022')).toBe(true);
    expect(accepts('2022', '2018')).toBe(false);
    expect(accepts('', '')).toBe(true);
  });

  it('keeps work dates in order', () => {
    expect(problems({})).toEqual([]);
    expect(problems({ end_year: '2020' })).toEqual(['end_year']);
    expect(problems({ start_year: '2999', end_year: '2999', end_month: '12' })).toEqual([
      'start_year',
    ]);
  });

  it('asks for an end only when the job has ended', () => {
    const open = { end_month: '', end_year: '' };
    expect(problems(open)).toEqual(['end_month', 'end_year']);
    expect(problems({ ...open, is_current: true })).toEqual([]);
  });
});
