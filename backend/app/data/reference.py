"""Suggestions offered by the apps' pickers.

Nothing is validated against these lists: people can type any place, industry
or category, and the lists can grow without a release of the mobile app.
"""

REGIONS: dict[str, list[str]] = {
    "Addis Ababa": ["Addis Ababa"],
    "Afar": ["Semera", "Asaita", "Awash", "Logiya"],
    "Amhara": ["Bahir Dar", "Gondar", "Dessie", "Debre Birhan", "Debre Markos", "Kombolcha",
               "Woldia", "Debre Tabor", "Lalibela"],
    "Benishangul-Gumuz": ["Asosa", "Gilgel Beles"],
    "Central Ethiopia": ["Hosaena", "Butajira", "Welkite", "Worabe", "Durame"],
    "Dire Dawa": ["Dire Dawa"],
    "Gambela": ["Gambela"],
    "Harari": ["Harar"],
    "Oromia": ["Adama", "Jimma", "Bishoftu", "Shashamane", "Sheger", "Asella", "Nekemte",
               "Ambo", "Burayu", "Sebeta", "Mojo", "Robe", "Batu"],
    "Sidama": ["Hawassa", "Yirgalem", "Aleta Wendo"],
    "Somali": ["Jijiga", "Gode", "Kebri Dahar", "Degehabur"],
    "South Ethiopia": ["Wolaita Sodo", "Arba Minch", "Dilla", "Jinka", "Sawla"],
    "South West Ethiopia Peoples'": ["Bonga", "Mizan Aman", "Tepi", "Tarcha"],
    "Tigray": ["Mekelle", "Adigrat", "Axum", "Shire", "Adwa"],
}

INDUSTRIES = [
    "Agriculture", "Banking and Finance", "Construction and Real Estate", "Education",
    "Energy and Utilities", "Government and Public Services", "Health Care",
    "Hospitality and Tourism", "Information Technology", "Insurance", "Legal Services",
    "Manufacturing", "Media and Communications", "Mining", "NGO and Development",
    "Retail and Trade", "Telecommunications", "Textile and Garment",
    "Transport and Logistics", "Other",
]

JOB_CATEGORIES = [
    "Accounting and Finance", "Administration and Secretarial", "Agriculture",
    "Architecture and Construction", "Business and Management", "Customer Service",
    "Design and Creative", "Education and Training", "Engineering", "Health Care",
    "Hospitality", "Human Resources", "Information Technology", "Legal", "Logistics and Driving",
    "Manufacturing", "Marketing and Communications", "Research and Science",
    "Sales", "Security", "Social Work and Community", "Software Development", "Other",
]

LANGUAGES = [
    "Amharic", "Afaan Oromoo", "Tigrinya", "Somali", "Afar", "Sidaamu Afoo", "Wolaytta",
    "Hadiyya", "Gurage", "Harari", "English", "Arabic", "French", "Chinese",
]
