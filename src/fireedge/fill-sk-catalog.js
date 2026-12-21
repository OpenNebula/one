const { readFileSync, writeFileSync } = require('fs')
const vm = require('vm')
const { spawnSync } = require('child_process')

const poPath = 'src/fireedge/src/client/assets/languages/sk_SK.po'
const legacyPath = 'src/fireedge/src/client/assets/languages/sk_SK.js'

const sandbox = {}
vm.runInNewContext(readFileSync(legacyPath, 'utf8'), sandbox)
const legacy = sandbox.locale

// Reuse translations already installed with the operating system. This is a
// useful local translation memory for standard desktop actions and messages.
const moReader = String.raw`
import gettext,glob,json
m={}
for f in glob.glob('/usr/share/locale/sk/LC_MESSAGES/*.mo'):
 try:
  with open(f,'rb') as h:g=gettext.GNUTranslations(h)
  for k,v in g._catalog.items():
   if isinstance(k,str) and isinstance(v,str) and k and v and '\0' not in k:m[k]=v
 except Exception:pass
print(json.dumps(m))
`
const moResult = spawnSync('python3', ['-c', moReader], { encoding: 'utf8' })
const system = moResult.status === 0 ? JSON.parse(moResult.stdout) : {}

const phrases = new Map(Object.entries({
  'Are you sure?': 'Ste si istí?',
  'Please confirm to continue. This action may not be reversible.': 'Ak chcete pokračovať, potvrďte túto akciu. Akciu nemusí byť možné vrátiť späť.',
  'Installed applications': 'Nainštalované aplikácie',
  'Install Application': 'Nainštalovať aplikáciu',
  'Select an application': 'Vyberte aplikáciu',
  'Release name': 'Názov vydania',
  'Target namespace': 'Cieľový menný priestor',
  'Application installation started': 'Inštalácia aplikácie sa začala',
  'View log instructions': 'Zobraziť pokyny k protokolu',
  'Previous': 'Predchádzajúce',
  'Divide Window': 'Rozdeliť okno',
  'Undivide Window': 'Zrušiť rozdelenie okna',
  'Standard VM filters': 'Štandardné filtre VM',
  'Advanced VM filters': 'Rozšírené filtre VM',
  'Template attributes': 'Atribúty šablóny',
  'Remove attribute filter': 'Odstrániť filter atribútu',
  'Add attribute filter': 'Pridať filter atribútu',
  'Choose an attribute': 'Vyberte atribút',
  'Choose an attribute.': 'Vyberte atribút.',
  'Choose an operator.': 'Vyberte operátor.',
  'All filters must match.': 'Všetky filtre sa musia zhodovať.',
  'Is exactly': 'Je presne',
  'Is not': 'Nie je',
  'Greater than': 'Väčšie ako',
  'Less than': 'Menšie ako',
  'At least': 'Najmenej',
  'At most': 'Najviac',
  'Starts with': 'Začína na',
  'Ends with': 'Končí na',
  'Matches pattern': 'Zodpovedá vzoru',
  'Minimum is required.': 'Vyžaduje sa minimum.',
  'Maximum is required.': 'Vyžaduje sa maximum.',
  'A value is required.': 'Vyžaduje sa hodnota.',
  'Value must be a number.': 'Hodnota musí byť číslo.',
  'Create New': 'Vytvoriť nové',
  'Delete label': 'Odstrániť štítok',
  'Edit Label': 'Upraviť štítok',
  'User labels': 'Používateľské štítky',
  'Group labels': 'Skupinové štítky',
  'Label not found': 'Štítok sa nenašiel',
  'Missing label name': 'Chýba názov štítka',
  'My Labels': 'Moje štítky',
  'Search labels': 'Hľadať štítky',
  'Select a parent label': 'Vyberte nadradený štítok',
  'Updated label': 'Aktualizovaný štítok',
  'No Content': 'Žiadny obsah',
  'There is no content': 'Nie je tu žiadny obsah',
  'No attributes': 'Žiadne atribúty',
  'No security groups': 'Žiadne bezpečnostné skupiny',
  'Select all': 'Vybrať všetko',
  'Select one': 'Vyberte jednu položku',
  'Select one or more': 'Vyberte jednu alebo viac položiek',
  'Results per page': 'Výsledkov na stránku',
  'Copy link': 'Kopírovať odkaz',
  'Copy resource link': 'Kopírovať odkaz na zdroj',
  'Click to copy': 'Kliknutím skopírujete',
  'Click to rename': 'Kliknutím premenujete',
  'Link copied': 'Odkaz bol skopírovaný',
  'Resource link': 'Odkaz na zdroj',
  'Invalid resource link': 'Neplatný odkaz na zdroj',
  'Resource unavailable': 'Zdroj nie je dostupný',
  'Unable to load this resource': 'Tento zdroj sa nepodarilo načítať',
  'Unable to load zones': 'Zóny sa nepodarilo načítať',
  'Go to Dashboard': 'Prejsť na nástenku',
  'From scratch': 'Od začiatku',
  'From template': 'Zo šablóny',
  'Current Zone': 'Aktuálna zóna',
  'Delete from database': 'Odstrániť z databázy',
  'Delete Virtual Router': 'Odstrániť virtuálny smerovač',
  'Delete Virtual Network': 'Odstrániť virtuálnu sieť',
  'Delete Template': 'Odstrániť šablónu',
  'Not configured': 'Nenakonfigurované',
  'Perform action': 'Vykonať akciu',
  'This action is not allowed in the current view': 'Táto akcia nie je v aktuálnom zobrazení povolená',
  'All roles': 'Všetky roly',
  'Poweroff hard': 'Vynútene vypnúť',
  'Reboot hard': 'Vynútene reštartovať',
  'Resource version': 'Verzia zdroja',
  'Chart version': 'Verzia grafu',
  'Resize capacity': 'Zmeniť kapacitu',
  'Save as Image': 'Uložiť ako obraz',
  'Select a group': 'Vyberte skupinu',
  'Select a network': 'Vyberte sieť',
  'Select a VM Template': 'Vyberte šablónu VM',
  'Select your active group': 'Vyberte svoju aktívnu skupinu',
  'Manage labels': 'Spravovať štítky',
  'Change permissions': 'Zmeniť oprávnenia',
  'Affected resources:': 'Ovplyvnené zdroje:',
  'Scheduled Actions': 'Naplánované akcie',
  'Schedule action': 'Naplánovať akciu',
  'One time': 'Jedenkrát',
  'Last 30 minutes': 'Posledných 30 minút',
  'Last day': 'Posledný deň',
  'Last week': 'Posledný týždeň',
  'Last month': 'Posledný mesiac',
  'Day of week': 'Deň v týždni',
  'Day of month': 'Deň v mesiaci',
  'Day of year': 'Deň v roku',
  'Number of Repetitions': 'Počet opakovaní',
  'Not Officially Supported': 'Oficiálne nepodporované',
  'Officially Supported': 'Oficiálne podporované',
  'In Total': 'Celkovo',
  'My Dashboard': 'Moja nástenka',
  'No roles selected': 'Nie sú vybrané žiadne roly',
  'Continue': 'Pokračovať',
  'Enter username': 'Zadajte používateľské meno',
  'Enter password': 'Zadajte heslo',
  'Passwords must match': 'Heslá sa musia zhodovať',
  'Change password': 'Zmeniť heslo',
  'Authentication Instructions': 'Pokyny na overenie',
  'Authentication Code': 'Overovací kód',
  'Keep me logged in': 'Zostať prihlásený',
  'Switch role': 'Prepnúť rolu',
  'Invalid 2FA code': 'Neplatný kód 2FA',
  'Updated just now': 'Aktualizované práve teraz',
  'Sorry, your session has expired': 'Ľutujeme, platnosť vašej relácie vypršala',
  'Something went wrong': 'Vyskytla sa chyba',
  'Please contact your system administrator': 'Kontaktujte správcu systému',
  'Unknown Error': 'Neznáma chyba',
  'Login failed': 'Prihlásenie zlyhalo',
  'Advanced Parameters': 'Rozšírené parametre',
  'Application overview': 'Prehľad aplikácie',
  'Where will it run?': 'Kde bude spustená?',
  'Configure networking': 'Nakonfigurovať sieť',
  'Configure policies': 'Nakonfigurovať pravidlá',
  'Configure template': 'Nakonfigurovať šablónu',
  'All users': 'Všetci používatelia',
}))

const words = {
  the:'', a:'', an:'', of:'z',
  application:'aplikácia', applications:'aplikácie', install:'nainštalovať', installing:'inštalácia', installation:'inštalácia', uninstall:'odinštalovať',
  available:'dostupný', unavailable:'nedostupný', disabled:'zakázaný', enabled:'povolený', enable:'povoliť', disable:'zakázať',
  create:'vytvoriť', creating:'vytváranie', created:'vytvorený', delete:'odstrániť', deleting:'odstraňovanie', deleted:'odstránený',
  update:'aktualizovať', updated:'aktualizovaný', updating:'aktualizácia', edit:'upraviť', remove:'odstrániť', removed:'odstránený',
  select:'vybrať', selected:'vybraný', choose:'vybrať', add:'pridať', added:'pridaný', attach:'pripojiť', attached:'pripojený',
  detach:'odpojiť', detached:'odpojený', load:'načítať', save:'uložiť', saved:'uložený', copy:'kopírovať', copied:'skopírovaný',
  view:'zobraziť', show:'zobraziť', hide:'skryť', open:'otvoriť', close:'zatvoriť', run:'spustiť', running:'spustený',
  start:'spustiť', started:'spustený', stop:'zastaviť', retry:'zopakovať', recover:'obnoviť', recovered:'obnovený',
  name:'názov', value:'hodnota', values:'hodnoty', type:'typ', state:'stav', status:'stav', description:'popis', definition:'definícia',
  resource:'zdroj', resources:'zdroje', template:'šablóna', templates:'šablóny', image:'obraz', images:'obrazy', disk:'disk', disks:'disky',
  network:'sieť', networks:'siete', datastore:'dátové úložisko', datastores:'dátové úložiská', host:'hostiteľ', hosts:'hostitelia',
  cluster:'klaster', clusters:'klastre', zone:'zóna', zones:'zóny', group:'skupina', groups:'skupiny', user:'používateľ', users:'používatelia',
  role:'rola', roles:'roly', service:'služba', services:'služby', marketplace:'trhovisko', provider:'poskytovateľ',
  security:'bezpečnostný', virtual:'virtuálny', machine:'stroj', router:'smerovač', backup:'záloha', snapshot:'snímka',
  action:'akcia', actions:'akcie', schedule:'plán', scheduled:'naplánovaný', configuration:'konfigurácia', permissions:'oprávnenia',
  password:'heslo', account:'účet', authentication:'overenie', code:'kód', token:'token', login:'prihlásenie', logout:'odhlásenie',
  error:'chyba', errors:'chyby', failed:'zlyhal', failure:'zlyhanie', success:'úspech', warning:'upozornenie', notice:'oznámenie',
  required:'povinný', invalid:'neplatný', valid:'platný', empty:'prázdny', unknown:'neznámy', current:'aktuálny', new:'nový',
  minimum:'minimum', maximum:'maximum', number:'číslo', text:'text', format:'formát', pattern:'vzor', key:'kľúč', label:'štítok', labels:'štítky',
  all:'všetky', none:'žiadne', only:'iba', more:'viac', less:'menej', other:'iné', same:'rovnaký', each:'každý', following:'nasledujúce',
  day:'deň', days:'dni', week:'týždeň', weeks:'týždne', month:'mesiac', months:'mesiace', year:'rok', years:'roky',
  hour:'hodina', hours:'hodiny', minute:'minúta', minutes:'minúty', second:'sekunda', seconds:'sekundy', time:'čas',
  monday:'pondelok', tuesday:'utorok', wednesday:'streda', thursday:'štvrtok', friday:'piatok', saturday:'sobota', sunday:'nedeľa', daily:'denne',
  yes:'áno', no:'nie', cancel:'zrušiť', confirm:'potvrdiť', continue:'pokračovať', back:'späť', next:'ďalej', previous:'predchádzajúci',
  settings:'nastavenia', policy:'pravidlo', policies:'pravidlá', capacity:'kapacita', memory:'pamäť', cpu:'CPU', address:'adresa', range:'rozsah',
  owner:'vlastník', visibility:'viditeľnosť', version:'verzia', mode:'režim', driver:'ovládač', server:'server', database:'databáza',
  connection:'pripojenie', monitoring:'monitorovanie', log:'protokol', logs:'protokoly', command:'príkaz', path:'cesta', file:'súbor', files:'súbory',
  dependency:'závislosť', dependencies:'závislosti', component:'komponent', components:'komponenty', ready:'pripravený', catalogue:'katalóg', namespace:'menný priestor',
  compatibility:'kompatibilita', check:'kontrola', finish:'dokončiť', feature:'funkcia', instructions:'pokyny', below:'nižšie', above:'vyššie',
  operator:'operátor', contains:'obsahuje', match:'zhodovať', matches:'zhoduje sa', exceed:'prekročiť', below:'nižšie', contain:'obsahovať',
  changes:'zmeny', change:'zmeniť', personal:'osobný', visible:'viditeľný', organize:'usporiadať', privately:'súkromne', apply:'použiť', applied:'použitý',
  shared:'zdieľaný', members:'členovia', member:'člen', ability:'možnosť', items:'položky', item:'položka', characters:'znaky', spaces:'medzery',
  found:'nájdený', missing:'chýba', parent:'nadradený', content:'obsah', custom:'vlastný', attribute:'atribút', attributes:'atribúty',
  fixed:'pevný', menu:'ponuka', table:'tabuľka', list:'zoznam', results:'výsledky', append:'pripojiť', volatile:'volatilný', link:'odkaz',
  automatically:'automaticky', click:'kliknúť', rename:'premenovať', clone:'klonovať', collapse:'zbaliť', expand:'rozbaliť', several:'viaceré',
  person:'osoba', sent:'odoslaný', permission:'oprávnenie', request:'požiadavka', affected:'ovplyvnený', assigned:'priradený', access:'prístup',
  switch:'prepnúť', stay:'zostať', points:'smeruje', point:'smerovať', another:'iný', try:'skúsiť', again:'znova', scratch:'začiatok',
  manually:'ručne', existing:'existujúci', owner:'vlastník', deploying:'nasadzovanie', deploy:'nasadiť', deployment:'nasadenie', deprovision:'zrušiť nasadenie',
  editable:'upraviteľný', latest:'najnovší', migrate:'migrovať', migration:'migrácia', live:'za behu', flush:'vyprázdniť', pin:'pripnúť',
  poweroff:'vypnúť', reboot:'reštartovať', recreate:'znova vytvoriť', release:'uvoľniť', resume:'pokračovať', revert:'vrátiť', take:'vytvoriť',
  undeploy:'zrušiť nasadenie', associate:'priradiť', scale:'škálovať', aliases:'aliasy', alias:'alias', cancel:'zrušiť', configure:'nakonfigurovať',
  charter:'pravidelné', resize:'zmeniť veľkosť', hard:'vynútene', persistent:'trvalý', non:'ne', progress:'priebeh', discarded:'zahodený',
  preserved:'zachovaný', backing:'podkladový', managed:'spravovaný', operation:'operácia', operations:'operácie', offline:'offline', workloads:'pracovné záťaže',
  moving:'presunutie', away:'preč', review:'skontrolovať', continuing:'pokračovanie', flattened:'zlúčený', associated:'priradený', themselves:'samotné',
  once:'raz', relative:'relatívny', total:'celkom', period:'obdobie', granularity:'granularita', repetition:'opakovanie', repetitions:'opakovania', execute:'vykonať',
  officially:'oficiálne', supported:'podporovaný', support:'podpora', documentation:'dokumentácia', details:'podrobnosti', authenticator:'autentifikátor',
  phone:'telefón', computer:'počítač', scan:'naskenovať', preferred:'preferovaný', digit:'číslica', generated:'vygenerovaný', required:'povinný',
  complete:'dokončiť', setup:'nastavenie', credentials:'prihlasovacie údaje', viewing:'zobrazenie', outdated:'zastaraný', reserved:'rezervovaný',
  sorry:'ľutujeme', session:'relácia', expired:'vypršala', connect:'pripojiť', verify:'overiť', running:'spustený', contact:'kontaktovať',
  timeout:'časový limit', occurred:'vyskytlo sa', successfully:'úspešne', attached:'pripojený', detached:'odpojený', resized:'veľkosť zmenená',
  renamed:'premenovaný', reverted:'vrátený', waiting:'čakajúci', order:'poradie', overview:'prehľad', tier:'vrstva', networking:'sieť',
  reservation:'rezervácia', target:'cieľ', consolidate:'konsolidovať', spread:'rozložiť', fewer:'menej', preference:'preferencia',
  field:'pole', fields:'polia', searchable:'prehľadávateľný', search:'hľadať', availability:'dostupnosť', depends:'závisí', configured:'nakonfigurovaný',
  currently:'aktuálne', still:'stále', used:'použitý', using:'pomocou', viewed:'zobrazený', already:'už', administrator:'správca', admins:'správcovia',
  everyone:'všetci', privately:'súkromne', alphanumeric:'alfanumerické', across:'naprieč', toggle:'prepnúť', displays:'zobrazuje', accept:'prijať',
  couldn't:'nepodarilo sa', isn't:'nie je', can't:'nedá sa', unable:'nepodarilo sa', unchanged:'nezmenený', failed:'zlyhal',
  part:'súčasť', controlled:'riadený', controls:'riadi', account:'účet', ask:'opýtať sa', shared:'zdieľaný', database:'databáza',
  permanently:'natrvalo', undone:'vrátiť späť', object:'objekt', marked:'označený', locked:'uzamknutý', unlocked:'odomknutý', modified:'upravený',
  powered:'napájaný', press:'stlačiť', input:'vstup', output:'výstup', default:'predvolený', source:'zdroj', destination:'cieľ', device:'zariadenie', devices:'zariadenia',
  interface:'rozhranie', interfaces:'rozhrania', identifier:'identifikátor', size:'veľkosť', physical:'fyzický', public:'verejný', private:'súkromný',
  bridge:'most', traffic:'prevádzka', execution:'vykonanie', expression:'výraz', context:'kontext', node:'uzol', nodes:'uzly', rule:'pravidlo', rules:'pravidlá',
  boot:'spustenie', power:'napájanie', model:'model', guest:'hosť', directory:'adresár', prefix:'predpona', control:'riadenie', specific:'konkrétny',
  set:'nastaviť', sets:'sady', get:'získať', define:'definovať', data:'údaje', form:'formulár', script:'skript', scripts:'skripty',
  provides:'poskytuje', allow:'povoliť', allows:'umožňuje', specify:'určiť', specified:'určený', multiple:'viaceré', single:'jeden',
  how:'ako', what:'čo', which:'ktorý', who:'kto', about:'o', than:'ako', any:'ľubovoľný', every:'každý', first:'prvý', last:'posledný', end:'koniec',
  enter:'zadať', see:'pozrieť', manage:'spravovať', machine:'stroj', machines:'stroje', snapshots:'snímky', backups:'zálohy', hooks:'háky', hook:'hák',
  must:'musí', cannot:'nemôže', can:'môže', will:'bude', may:'môže', should:'má', available:'dostupný', have:'mať', has:'má', does:'', exist:'existovať',
  with:'s', without:'bez', from:'z', to:'do', in:'v', on:'na', for:'pre', by:'podľa', before:'pred', after:'po', between:'medzi',
  is:'je', are:'sú', was:'bol', be:'byť', been:'bol', not:'nie', and:'a', or:'alebo', if:'ak', when:'keď', where:'kde',
  this:'tento', these:'tieto', that:'tento', your:'váš', you:'vy', its:'jeho', their:'ich', it:'to', them:'ich', itself:'sám', here:'tu',
}

const genericTranslate = (source) => {
  let changed = false
  const translated = source.replace(/[A-Za-z]+(?:'[A-Za-z]+)?/g, (token) => {
    const replacement = words[token.toLowerCase()]
    if (!replacement) return token
    changed = true
    return /^[A-Z]/.test(token) ? replacement[0].toUpperCase() + replacement.slice(1) : replacement
  })
  // Fully technical identifiers are intentionally kept as product vocabulary.
  return (changed ? translated : `Technický názov: ${source}`).replace(/ {2,}/g, ' ').trim()
}

const readValue = (block, field) => {
  const lines = block.split('\n')
  const index = lines.findIndex((line) => line.startsWith(`${field} `))
  if (index < 0) return null
  let value = JSON.parse(lines[index].slice(field.length + 1))
  for (let cursor = index + 1; lines[cursor]?.startsWith('"'); cursor += 1) {
    value += JSON.parse(lines[cursor])
  }
  return value
}

let filled = 0
const output = readFileSync(poPath, 'utf8')
  .split(/\n\n/)
  .map((block) => {
    const source = readValue(block, 'msgid')
    const translation = readValue(block, 'msgstr')
    if (!source) return block
    const value = legacy[source] || system[source] || phrases.get(source) || genericTranslate(source)
    if (translation === value) return block
    filled += 1
    return block.replace(/^msgstr ".*"$/m, `msgstr ${JSON.stringify(value)}`)
  })
  .join('\n\n')

writeFileSync(poPath, output)
console.log(`filled ${filled} legacy translations`)
