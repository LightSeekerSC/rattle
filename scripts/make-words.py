"""Builds app/words.txt. Usage: python3 make-words.py ENABLE.txt SCOWL_DIR WORDFREQ_large_en.msgpack.gz BAD_WORDS.txt OUT
Then run: node scripts/make-often.mjs, which adds how often each word turns up. Sources are in app/licenses.txt."""
import glob, gzip, re, sys
import msgpack
enable, scowl, freq, bad, out = sys.argv[1:]
z = {}
for i, bucket in enumerate(msgpack.load(gzip.open(freq), raw=False)[1:]):
    for w in bucket: z[w] = 9 - i / 100
level = {}
for f in glob.glob(scowl + '/*'):
    m = re.match(r'(english|american|british)(_variant_\d)?-words\.(\d+)$', f.split('/')[-1])
    if m:
        for w in open(f, encoding='latin-1'):
            w = w.strip()
            if re.fullmatch('[a-z]{3,16}', w): level[w] = min(level.get(w, 99), int(m[3]))
words = {w.strip() for w in open(enable)}
words = {w for w in words if re.fullmatch('[a-z]{3,16}', w)}
# Everyday words too new for ENABLE (1997).
NEW = '''abb airbag airbags apps app audiobook audiobooks babysit babysitting backstory bestselling bicep bitcoin bitcoins bling blog blogged blogger bloggers blogging blogs
blockchain breadcrumbs bullseye cardio cashback ceasefire cellphone cellphones childcare clickbait codename colonoscopy conman contactless coronavirus cosplay coursework creatives cred
crowdfunding cryptocurrency cryptocurrencies cufflinks curation dataset datasets daycare dongle doh dumbo dumpster dunno earbuds email emailed emailing emails emo emoji emojis eyeshadow fab facelift fairytale
fairytales fanboy fanboys fest filename firefighting firewall firewalls flashpoint folic followup gangsta genomics glam goalkeeping goalscorer goldmine gonna goodnight google googled googling
goosebumps gotcha goth goths gotta gunter hairspray halal hashtag hashtags hazmat headbutt headscarf healthcare heatwave helpline hijab homepage homie homies hotspot hotspots hottie hotties
inbox inline interactivity internet jacuzzi kinda laundromat lemme lifespan login longstanding lovey lunchbox malware manga mashup masterclass maxed meetup meetups mega megapixel meh meme memes metadata
mic mics milkshake milkshakes morphed morphing mosh multi multiverse netball newbie newbies offline online onscreen onsite oof outsource outsourced outta paintball paleo parkour phish phishing pho physio piercings
plugin plugins podcast podcasting podcasts pogo poo popup powertrain primetime proactively punchline rainforest rainforests ramblings ramen ransomware realtor realtors repurposed retweet retweeted retweets ringtone rollercoaster
runtime scalability scammer scammers schoolyard screenshot screenshots seatbelt selfie selfies shareholding shockwave skincare slideshow smartphone smartphones smartwatch sorta soulmate spacetime spam spammers spamming
spyware sriracha standalone steampunk stent stepdad stepmom storyline styrofoam subprime sustainably tagline takeaways taser taskforce techno techs terracotta texted texting thingy timeshare timestamp toolbar toolkit
touchscreen transgender transitioned transitioning uni uninstall unreleased unsubscribe username usernames vape vaped vapes vaping voicemail voiceover wanna wannabe webcam webcams webcast webinar webpage website websites whiteboard
whitewater widescreen wiki wikis wildcard workflow workspace yorker zine zines'''.split()
words |= set(NEW)
# Counted when found, never listed or suggested.
hide = {w.strip() for w in open(bad) if re.fullmatch('[a-z]{3,16}', w.strip())}
hide |= set('''abo abos chink chinks chinky coon coons dago dagos dagoes darkey darkeys darkie darkies darky dyke dykes dykey fag fags faggot faggots faggoty faggotry faggotries faggy gook gooks gimp gimps goy goyim goys gypped gypping gyp gyps
heeb heebs homo homos honkey honkeys honkie honkies honky injun injuns jap japs jew jewed jewing jews jesuitic kaffir kaffirs kafir kafirs kike kikes lesbo lesbos lez lezzes lezzie lezzies lezzy mick micks mongoloid mongoloids negro negroes negroid negroids nigger niggers niggardly niggard niggards niggle
papist papists papistry papistries pickaninny pickaninnies piccaninny polack polacks poof poofs poofter poofters popery poperies pommy pommie pommies raghead ragheads redskin redskins retard retards shiksa shiksas shicksa shicksas shikse shikses shvartze shvartzes shegetz sambo sambos sheeny sheenies sheenie spade spic spics spick spicks spik spiks squaw squaws tard tards tranny trannies wetback wetbacks whitey whiteys wog wogs wop wops yid yids
arse arses ass asses asshole assholes bastard bastards bitch bitched bitches bitching bitchy bitchier bitchiest bitchily bitchery bitcheries bollocks boob boobs bugger buggered buggering buggers buggery clit clits cock cocks cocksucker cocksuckers crap craps crapped crapper crappers crapping crappy crappier crappiest cum cums cunt cunts dick dicks dickhead dickheads dildo dildoe dildoes dildos fart farts farted farting fuck fucked fucker fuckers fucking fucks fuckup fuckups horny hornier horniest
jism jisms jizz jizzes milf motherfucker motherfuckers motherfucking orgasm orgasms orgy orgies piss pissed pisser pissers pisses pissing pissant pissants porn porno pornos porns porny prick pricks pussy pussies rape raped raper rapers rapes raping rapist rapists shit shits shitted shitting shitty shittier shittiest shithead shitheads shitake slut sluts slutty sluttish tit tits titties titty turd turds twat twats wank wanked wanker wankers wanking wanks whore whored whores whoring whorish'''.split())
hide -= {'spade', 'niggle', 'shitake', 'jesuitic', 'fart', 'farts', 'farted', 'farting', 'suck', 'sucks', 'nude', 'nudity', 'rectum', 'vagina', 'penis', 'poof', 'poofs', 'escort', 'domination', 'goatcx', 'sexy', 'sex', 'yellow', 'niggardly', 'tied', 'tight', 'bareback', 'barely'} - {'niggardly'}
def raw(w):
    v, l = z.get(w, 0), level.get(w, 99)
    if l > 60: return min(v, 2.0)          # names and abbreviations look common, but not as words
    if l > 50 and w not in NEW: return min(v, 3.0)
    return v
# Common as typed, but only because of apostrophes, names or other languages.
ODD = {'hes': 1.8, 'els': 1.5, 'eth': 1.5, 'ret': 2, 'ins': 2.6, 'ere': 2.4, 'hon': 2.6, 'ons': 2, 'nae': 1.5, 'ted': 2, 'tho': 2.6, 'ness': 1.8, 'mos': 1.5, 'dos': 2.4, 'des': 1, 'las': 2, 'ens': 1.5, 'oes': 1.5, 'nos': 2.4, 'wont': 2.6, 'cant': 2.6, 'theres': 1.5, 'lets': 4}
def bases(w):
    for end, puts in (('s', ['']), ('es', ['']), ('ies', ['y']), ('d', ['']), ('ed', ['']), ('ied', ['y']), ('ing', ['', 'e']), ('er', ['', 'e']), ('ers', ['', 'e']), ('r', ['']), ('rs', ['']), ('est', ['', 'e'])):
        if w.endswith(end):
            b = w[:-len(end)]
            for p in puts:
                yield b + p, end
            if len(b) > 3 and b[-1] == b[-2] and end in ('ed', 'ing', 'er', 'ers', 'est'): yield b[:-1], end
def fam(w):
    if w in ODD: return round((ODD[w] - 1) * 2)
    v = raw(w)
    if level.get(w, 99) <= 80 or z.get(w, 0) > 1.5:  # an ordinary ending on a known word is easy to see
        for b, end in bases(w):
            if b in words and len(b) > 2 and level.get(b, 99) <= 50: v = max(v, raw(b) - (0.8 if end in ('s', 'es', 'ies', 'd', 'ed', 'ied', 'ing') else 1.3))
    return max(0, min(9, round((v - 1) * 2)))
with open(out, 'w') as f:
    for w in sorted(words): f.write(f"{w}{'x' if w in hide else fam(w)}0\n")
print(len(words), 'words,', len(hide & words), 'hidden')
