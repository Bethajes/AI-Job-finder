"""The language of emails and notifications.

The English text is the key, as in the apps. `tests/test_translations.py` fails
when a text has no Amharic.
"""

from datetime import datetime, timedelta, timezone

DEFAULT_LANGUAGE = "en"
# Ethiopia is three hours ahead of UTC all year.
ETHIOPIA_TIME = timezone(timedelta(hours=3))


def t(language: str, text: str, **values: object) -> str:
    return (AMHARIC[text] if language == "am" else text).format(**values)


def interview_time(moment: datetime, language: str) -> str:
    """In Ethiopian time. The Amharic also gives the hour on the 12-hour local
    clock, which starts at sunrise: 09:00 alone could be read as 15:00."""
    local = moment.astimezone(ETHIOPIA_TIME)
    if language != "am":
        return f"{local:%A} {local.day} {local:%B %Y, %H:%M} (Addis Ababa time)"
    part = ("ከሌሊቱ", "ከጠዋቱ", "ከቀኑ", "ከምሽቱ")[local.hour // 6]
    hour = (local.hour - 6) % 12 or 12
    return (
        f"{AMHARIC_DAYS[local.weekday()]} {local.day} {AMHARIC_MONTHS[local.month - 1]} "
        f"{local:%Y, %H:%M} (በኢትዮጵያ ሰዓት አቆጣጠር {part} {hour}:{local:%M})"
    )


AMHARIC_DAYS = ("ሰኞ", "ማክሰኞ", "ረቡዕ", "ሐሙስ", "ዓርብ", "ቅዳሜ", "እሑድ")
# Of the Gregorian calendar, as in the apps.
AMHARIC_MONTHS = (
    "ጃንዋሪ", "ፌብሩዋሪ", "ማርች", "ኤፕሪል", "ሜይ", "ጁን",
    "ጁላይ", "ኦገስት", "ሴፕቴምበር", "ኦክቶበር", "ኖቬምበር", "ዲሴምበር",
)

# For the languages that a person picks from the list.
AMHARIC_LANGUAGES = {
    "Amharic": "አማርኛ", "Afaan Oromoo": "አፋን ኦሮሞ", "Tigrinya": "ትግርኛ", "Somali": "ሶማሊኛ",
    "Afar": "አፋርኛ", "Sidaamu Afoo": "ሲዳሙ አፎ", "Wolaytta": "ወላይትኛ", "Hadiyya": "ሀዲይኛ",
    "Gurage": "ጉራጊኛ", "Harari": "ሐረሪኛ", "English": "እንግሊዝኛ", "Arabic": "ዓረብኛ",
    "French": "ፈረንሳይኛ", "Chinese": "ቻይንኛ",
}

AMHARIC = {
    # A CV made from the profile
    "About me": "ስለ እኔ",
    "Work experience": "የሥራ ልምድ",
    "Education": "ትምህርት",
    "Skills": "ችሎታዎች",
    "Languages": "ቋንቋዎች",
    "Present": "እስካሁን",
    "Basic": "መሠረታዊ",
    "Conversational": "ለመግባባት የሚበቃ",
    "Fluent": "አቀላጥፎ",
    "Native": "የአፍ መፍቻ",
    # Every email
    "Hi {name},": "ሰላም {name}፣",
    "Hello,": "ሰላም፣",
    "If the button does not work, open this address:": "ቁልፉ ካልሠራ ይህን አድራሻ ይክፈቱ፦",
    # Account
    "Verify your email - {app}": "ኢሜይልዎን ያረጋግጡ - {app}",
    "Welcome to {app}": "እንኳን ወደ {app} በደህና መጡ",
    "Thank you for creating an account. Please confirm that this is your email address.":
        "መለያ ስለከፈቱ እናመሰግናለን። እባክዎ ይህ የእርስዎ ኢሜይል መሆኑን ያረጋግጡ።",
    "Verify email": "ኢሜይሉን አረጋግጥ",
    "The link works for 24 hours. If you did not create an account, ignore this email.":
        "ሊንኩ ለ24 ሰዓታት ይሠራል። መለያ ካልከፈቱ ይህን ኢሜይል ይተዉት።",
    "Verify your email": "ኢሜይልዎን ያረጋግጡ",
    "Here is the new verification link you asked for.": "የጠየቁት አዲስ የማረጋገጫ ሊንክ ይኸው።",
    "The link works for 24 hours.": "ሊንኩ ለ24 ሰዓታት ይሠራል።",
    "Your {app} account is verified": "የ{app} መለያዎ ተረጋግጧል",
    "Your email is verified": "ኢሜይልዎ ተረጋግጧል",
    "Your email address is confirmed and your {app} account is ready to use.":
        "የኢሜይል አድራሻዎ ተረጋግጧል፤ የ{app} መለያዎም ለአገልግሎት ዝግጁ ነው።",
    "Reset your password - {app}": "የይለፍ ቃልዎን ይቀይሩ - {app}",
    "Reset your password": "የይለፍ ቃልዎን ይቀይሩ",
    "We received a request to reset the password of your account.":
        "የመለያዎን የይለፍ ቃል ለመቀየር ጥያቄ ደርሶናል።",
    "Choose a new password": "አዲስ የይለፍ ቃል ይምረጡ",
    "The link works once and expires in 1 hour. If you did not ask for this, ignore this email; "
    "your password stays the same.":
        "ሊንኩ አንድ ጊዜ ብቻ ይሠራል፣ ከ1 ሰዓት በኋላም ጊዜው ያልፋል። ይህን ካልጠየቁ ኢሜይሉን ይተዉት፤ "
        "የይለፍ ቃልዎ አይቀየርም።",
    "Your password was changed - {app}": "የይለፍ ቃልዎ ተቀይሯል - {app}",
    "Your password was changed": "የይለፍ ቃልዎ ተቀይሯል",
    "The password of your account was just changed, and other devices were signed out.":
        "የመለያዎ የይለፍ ቃል አሁን ተቀይሯል፤ በሌሎች መሣሪያዎችም ላይ ከመለያዎ ወጥተዋል።",
    "If this was not you, reset your password now using “Forgot password” on the sign-in page.":
        "ይህን ያደረጉት እርስዎ ካልሆኑ፣ በመግቢያው ገጽ ላይ ያለውን የተረሳ የይለፍ ቃል መቀየሪያ ተጠቅመው አሁኑኑ ይቀይሩት።",
    # Applications
    "Application received: {job}": "ማመልከቻዎ ደርሷል፦ {job}",
    "Application received": "ማመልከቻዎ ደርሷል",
    "Your application for {job} at {company} was submitted.":
        "በ{company} ለ{job} ሥራ ያቀረቡት ማመልከቻ ተልኳል።",
    "We will email you when its status changes.": "ሁኔታው ሲቀየር በኢሜይል እናሳውቅዎታለን።",
    "New application: {job}": "አዲስ ማመልከቻ፦ {job}",
    "New application": "አዲስ ማመልከቻ",
    "{name} applied for {job}.": "{name} ለ{job} ሥራ አመልክተዋል።",
    "Open your employer dashboard to review the application.":
        "ማመልከቻውን ለማየት የአሠሪ ገጽዎን ይክፈቱ።",
    "Application update: {job}": "ስለ ማመልከቻዎ አዲስ መረጃ፦ {job}",
    "Application update": "ስለ ማመልከቻዎ አዲስ መረጃ",
    "Your application for {job} at {company} is now {status}.":
        "በ{company} ለ{job} ሥራ ያቀረቡት ማመልከቻ አሁን ያለበት ሁኔታ፦ {status}።",
    "Your application for {job} at {company} is now {status}. Interview: {time}.":
        "በ{company} ለ{job} ሥራ ያቀረቡት ማመልከቻ አሁን ያለበት ሁኔታ፦ {status}። ቃለ መጠይቅ፦ {time}።",
    "Your application for {job} at {company} is now {status}. Interview: {time}. Place: {place}":
        "በ{company} ለ{job} ሥራ ያቀረቡት ማመልከቻ አሁን ያለበት ሁኔታ፦ {status}። ቃለ መጠይቅ፦ {time}። ቦታ፦ {place}",
    "Interview: {time}.": "ቃለ መጠይቅ፦ {time}።",
    "Place: {place}": "ቦታ፦ {place}",
    "Open the application in the JobFinder app to confirm that you will come.":
        "እንደሚገኙ ለማረጋገጥ በJobFinder መተግበሪያ ውስጥ ማመልከቻውን ይክፈቱ።",
    "submitted": "ተልኳል",
    "under review": "በመታየት ላይ",
    "shortlisted": "ለቀጣዩ ዙር ተመርጠዋል",
    "at the interview stage": "ቃለ መጠይቅ ደረጃ ላይ",
    "at the offer stage": "የሥራ ቅጥር ጥሪ ደረጃ ላይ",
    "accepted": "ተቀባይነት አግኝቷል",
    "not successful this time": "በዚህ ጊዜ አልተሳካም",
    "withdrawn": "ተሰርዟል",
    "Application withdrawn: {job}": "ማመልከቻዎ ተሰርዟል፦ {job}",
    "Application withdrawn": "ማመልከቻዎ ተሰርዟል",
    "You withdrew your application for {job} at {company}.":
        "በ{company} ለ{job} ሥራ ያቀረቡትን ማመልከቻ ሰርዘዋል።",
    "Application sent": "ማመልከቻዎ ተልኳል",
    "You applied for {job} at {company}.": "በ{company} ለ{job} ሥራ አመልክተዋል።",
    "New applicant": "አዲስ አመልካች",
    # Interviews
    "Your interview is planned": "የቃለ መጠይቅዎ ቀጠሮ ተይዟል",
    "Your interview has changed": "የቃለ መጠይቅዎ ቀጠሮ ተቀይሯል",
    "Your interview for {job} at {company}: {time}. Place: {place}":
        "በ{company} ለ{job} ሥራ ያለዎት ቃለ መጠይቅ፦ {time}። ቦታ፦ {place}",
    "Interview confirmed": "ቃለ መጠይቁ ተረጋግጧል",
    "{name} will come to the interview for {job}: {time}.":
        "{name} ለ{job} ሥራ በሚደረገው ቃለ መጠይቅ ላይ እንደሚገኙ አረጋግጠዋል፦ {time}።",
    "{name} has confirmed.": "{name} እንደሚገኙ አረጋግጠዋል።",
    "{name} has not confirmed yet.": "{name} እንደሚገኙ ገና አላረጋገጡም።",
    # Reminders
    "Interview soon: {job}": "ቃለ መጠይቁ ደርሷል፦ {job}",
    "Interview soon": "ቃለ መጠይቁ ደርሷል",
    "Your interview for {job} at {company}: {time}.": "በ{company} ለ{job} ሥራ ያለዎት ቃለ መጠይቅ፦ {time}።",
    "Interview with {name} for {job}: {time}.": "ለ{job} ሥራ ከ{name} ጋር ያለዎት ቃለ መጠይቅ፦ {time}።",
    "If the time no longer suits you, write a message in the application.":
        "ሰዓቱ የማይመችዎ ከሆነ በማመልከቻው ውስጥ መልእክት ይጻፉ።",
    "Your job closes soon": "ያወጡት ሥራ በቅርቡ ይዘጋል",
    "{job} takes applications until {time}. Applicants so far: {count}. "
    "You can still choose a later date.":
        "ለ{job} ሥራ ማመልከት የሚቻለው እስከ {time} ነው። እስካሁን ያመለከቱ፦ {count}። አሁንም ቀኑን ማራዘም ይችላሉ።",
    "This is what JobFinder keeps about you. Your password is not in it, because only "
    "a scrambled form of it is kept. Private notes of employers and administrators are "
    "not in it either.":
        "ይህ JobFinder ስለ እርስዎ የያዘው መረጃ ነው። የይለፍ ቃልዎ እዚህ ውስጥ የለም፣ ምክንያቱም የሚቀመጠው "
        "ሊነበብ በማይችል መልኩ ብቻ ነው። የአሠሪዎች እና የአስተዳዳሪዎች የግል ማስታወሻዎችም እዚህ ውስጥ የሉም።",
    "Applicants are waiting": "አመልካቾች እየጠበቁ ነው",
    "Applicants are waiting: {company}": "አመልካቾች እየጠበቁ ነው፦ {company}",
    "New applicants at {company} who have waited more than three days: {count}.":
        "በ{company} ከሦስት ቀን በላይ የጠበቁ አዲስ አመልካቾች፦ {count}።",
    "Open your employer dashboard to look at them. Each one hears about it when "
    "you change the status, so nobody has to guess.":
        "እነሱን ለማየት የአሠሪዎች ገጽዎን ይክፈቱ። ሁኔታውን ሲቀይሩ እያንዳንዱ አመልካች ይነገረዋል፣ ስለዚህ ማንም መገመት የለበትም።",
    "A saved job closes soon": "ያስቀመጡት ሥራ በቅርቡ ይዘጋል",
    "{job} at {company} takes applications until {time}.":
        "በ{company} ለ{job} ሥራ ማመልከት የሚቻለው እስከ {time} ነው።",
    # Messages
    "New message: {job}": "አዲስ መልእክት፦ {job}",
    "New message": "አዲስ መልእክት",
    "{name} wrote to you about {job}.": "{name} ስለ {job} ሥራ ጽፈውልዎታል።",
    "Open the applicant in your employer dashboard to read and answer it.":
        "መልእክቱን ለማንበብና ለመመለስ በአሠሪ ገጽዎ ላይ አመልካቹን ይክፈቱ።",
    "Open the application in the JobFinder app to read and answer it.":
        "መልእክቱን ለማንበብና ለመመለስ በJobFinder መተግበሪያ ውስጥ ማመልከቻውን ይክፈቱ።",
    "Never pay money to get a job. If a message asks for it, report the message.":
        "ሥራ ለማግኘት ገንዘብ በፍጹም አይክፈሉ። መልእክቱ ገንዘብ ከጠየቀ ሪፖርት ያድርጉት።",
    # Jobs and companies
    "New job for you": "ለእርስዎ የሚሆን አዲስ ሥራ",
    "New job at a company you follow": "በሚከታተሉት ድርጅት አዲስ ሥራ",
    "New job for your search": "ከፍለጋዎ ጋር የሚዛመድ አዲስ ሥራ",
    "{job} at {company}": "{job}፣ {company}",
    "Company verified": "ድርጅቱ ተረጋግጧል",
    "Company verification declined": "የድርጅቱ ማረጋገጫ ተቀባይነት አላገኘም",
    "Company under review": "ድርጅቱ እየተመረመረ ነው",
    "{company} is now verified and shows the verified badge.":
        "{company} ተረጋግጧል፤ የተረጋገጠ ምልክትም ያሳያል።",
    "{company} could not be verified.": "{company}ን ማረጋገጥ አልተቻለም።",
    "{company} is being reviewed again.": "{company} እንደገና እየተመረመረ ነው።",
    "{company}: {note}": "{company}፦ {note}",
    "Note from the reviewer: {note}": "ከመርማሪው የተላከ ማስታወሻ፦ {note}",
    "Job taken down: {job}": "ሥራው ከገጹ ተነስቷል፦ {job}",
    "Job taken down": "ሥራው ከገጹ ተነስቷል",
    "A moderator took down {job}. Job seekers no longer see it.":
        "ተቆጣጣሪ {job} የሚለውን ሥራ ከገጹ አንስቷል። ሥራ ፈላጊዎች ከእንግዲህ አያዩትም።",
    "Note from the moderator: {note}": "ከተቆጣጣሪው የተላከ ማስታወሻ፦ {note}",
    "A moderator took down {job}.": "ተቆጣጣሪ {job} የሚለውን ሥራ ከገጹ አንስቷል።",
    "A moderator took down {job}. Reason: {note}":
        "ተቆጣጣሪ {job} የሚለውን ሥራ ከገጹ አንስቷል። ምክንያት፦ {note}",
    "Invitation to a team": "ወደ ቡድን ግብዣ",
    "{inviter} invites you to work on the jobs of {company}.":
        "{inviter} በ{company} ሥራዎች ላይ አብረው እንዲሠሩ ጋብዘውዎታል።",
    "Join {company} on {app}": "በ{app} ላይ {company}ን ይቀላቀሉ",
    "Join {company}": "{company}ን ይቀላቀሉ",
    "{inviter} would like you to help with the jobs and applicants of {company}.":
        "{inviter} የ{company}ን ሥራዎችና አመልካቾች በማስተዳደር እንዲያግዙ ይፈልጋሉ።",
    "Sign in to the employer dashboard with this email address, or create an employer account "
    "with it. The invitation waits for you there.":
        "በዚህ የኢሜይል አድራሻ ወደ አሠሪዎች ገጽ ይግቡ ወይም በእሱ የአሠሪ መለያ ይክፈቱ። ግብዣው እዚያ ይጠብቅዎታል።",
    "Open the invitation": "ግብዣውን ክፈት",
    "The invitation is open for {days} days. If you do not know this person, ignore this email.":
        "ግብዣው ለ{days} ቀናት ክፍት ነው። ይህን ሰው ካላወቁት ኢሜይሉን ይተዉት።",
    # The list of applicants as a spreadsheet
    "Applicants": "አመልካቾች",
    "Name": "ስም",
    "Status": "ሁኔታ",
    "Job": "ሥራ",
    "Company": "ድርጅት",
    "Applied on": "ያመለከቱበት ቀን",
    "Email": "ኢሜይል",
    "Phone": "ስልክ",
    "Profession": "ሙያ",
    "City": "ከተማ",
    "Years of experience": "የሥራ ልምድ በዓመት",
    "Skills for the job": "ለሥራው የሚያስፈልጉ ችሎታዎች",
    "Interview time": "የቃለ መጠይቅ ሰዓት",
    "Interview place": "የቃለ መጠይቅ ቦታ",
    "Answers": "መልሶች",
    "Your notes": "ማስታወሻዎችዎ",
    "New": "አዲስ",
    "Under review": "በመታየት ላይ",
    "Shortlisted": "ለቀጣዩ ዙር የተመረጡ",
    "Interview": "ቃለ መጠይቅ ላይ",
    "Offer made": "የሥራ ቅጥር ጥሪ ቀርቧል",
    "Accepted": "የተቀጠሩ",
    "Rejected": "ያልተመረጡ",
    "Withdrawn": "በአመልካቹ የተሰረዘ",
}
