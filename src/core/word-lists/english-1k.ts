import { english200 } from "./english-200";
import { makeWordList } from "./list-utils";

const broaderWords = makeWordList(`
ability able aboard absence absent absolute absorb abstract absurd abuse academic
academy accept access accident account accurate accuse achieve acid acknowledge
acquire across act action active actor actual adapt address adjust admire admit
adopt adult advance advantage adventure advice affair affect afford afraid agency
agenda agent aggressive ahead aid aim air alarm album alert alive alone along
already alter amazing ambition amount amused analysis ancient anger angle angry
animal announce annual answer anxiety apart apology appeal apple apply appoint
approach approve april argue arise arm army around arrange arrest arrive art
article artist aside asleep aspect assist assume attack attempt attend attention
attitude attract audience august aunt author autumn available average avoid awake
award aware awful baby balance ball band bank bar barely bargain barrel basic
basket bath battle beach bear beat beauty become bedroom beer before behavior
behind bell belong below belt bench benefit beside best better between beyond
bicycle big bill bird birth bitter black blame blank blind block blood blue board
boat body bone book border born borrow both bother bottle bottom bowl box boy
brain branch brand brave bread breathe bridge brief bright broad brother brown
brush budget burn bus business busy button cabin cabinet cake calculate calm camera
camp campaign campus cancel cancer candidate cap capable capital captain capture
care career careful carpet cartoon cash cast cat category celebrate cell center
central century certain chair challenge chance channel chapter charge charity chart
cheap check cheek cheese chemical chest chicken chief choice church circle citizen
civil claim class clean clear clever climate climb clock close cloth cloud club
coach coast coffee cold collect college color column combine comfort command comment
commercial commit common communicate compare compete complete complex computer
concern condition conduct confirm connect conscious consequence contact contain
content context control cook cool copy corner correct cost count country couple
courage course court cousin crack craft crash crazy cream crime crisis critic crop
cross crowd crucial cry culture cup curious current customer cycle daily damage
dance danger dark data date daughter dawn dead deal dear death debate december
deep defeat defend define degree demand deny department depend describe desert
design desk detail determine device devote difference difficult dinner direct
direction director discover discuss disease dish distance district divide doctor
dog door double doubt down dream dress drink drive drop drug dry during duty each
early earth east easy edge education effect effort eight either elder elect
electric else email emerge emotion employ empty enable encourage enemy energy
engage engine enjoy enough enter entire environment equal escape especially
establish event ever every evidence exact example exchange excite exercise exist
experience expert face facility fail fair family famous far farm fast father fear
feature february feed few field fight figure fill film final finance find fine
finger finish fire firm fish five fix flag flat flight floor flower fly focus food
foot force foreign forest forget form forward four free fresh friday front fruit
full fund funny future garden gas gather general gentle glass goal gold gone grade
grand grass gray green ground guess gun hair half hall hang happy hard harm hat
hate health heart heat heavy height hello high history hold hole holiday horse
hospital hot hotel huge human hundred hungry husband ice image imagine important
improve inch increase indeed industry information inside instead interest
international interview introduce issue item january job join joke judge july jump
june key kid kill kitchen knee knife language large last late laugh launch lawyer
layer lazy left leg legal less lesson letter level library lie likely link list
listen local long machine magazine main maintain major man manage manner map march
market marriage material matter may meal mean measure media medical memory mention
message method middle might mile milk mind minute miss mission model modern moment
monday money month mood morning mother mouth movie much music must nation natural
near nearly necessary neck need network never news next nice night nine north note
nothing notice november object october off office often oil old once online operation
opinion opportunity option order organization original outside own page pain paint
pair paper parent park particular partner party past pattern peace performance
perhaps period person phone photo pick picture piece plan plant player please
police policy poor popular position possible practice prepare present pressure
pretty price private probably process product program project protect prove public
purpose push quality question quick quiet quite race radio rain range rather ready
real reason recent record red reduce region relate relationship release research
resource response rest result rich ride right risk river road rock role round rule
safe same save school science score sea season seat second section security sense
series serious seven several shape share ship shirt shoe shoot shop short shoulder
sign simple since sing single sister six size skill skin sleep slow small smile
social soft soldier something sometimes son song soon sound south space special
sport spring stage state station step still store street strong student study stuff
style subject success summer system table teach team television ten test thank
thing third though thought thousand three through today together tonight too top
total tough town trade training travel tree trouble true truth tuesday under unit
until usually value view visit voice wall war warm wash waste wave wear wednesday
week weight west white whole wide wife wild window winter wish without word worker
worry worth wrong yard yes young above abroad acceptably accessible accompany
accomplish according achievement acoustic activate activity addition adequate
admission adolescent advertise aircraft airline airport alliance alphabet already
alternative amateur ambassador ambulance ancestor anniversary anticipate anybody
anymore anyone anything anyway anywhere apartment apparent appetite application
appointment appreciate architecture argument arithmetic arrange arrival artificial
athlete atmosphere attach attractive automatic background badly bake balcony balloon
banana baseball basement bathroom battery bean beard beautiful beef beginning bicycle
biology blanket bless borderless breakfast brick brilliant broken browser bubble
bucket building bullet bunch cable cafeteria calendar campaigner candle candy canvas
capacity cardboard castle casual ceiling celebration ceremony chain character chase
chat childhood chocolate cinema circumstance classic classroom client clothing coach
coal code combination comedy comfortable committee communication complaint conclusion
concrete confidence conflict confuse connection construction conversation cookie
corporate cotton creature credit crew crowding database deadline decision delivery
democracy demonstrate dentist destination diamond dictionary digital document
domestic drama drawing driver economy editor emergency employee employer engineering
entrance episode equipment error essential estimate evening examination excellent
factory failure familiar farmer fashion feedback female festival fiction fifteen
fifty fishing football formula friendship function furniture garage gift girlfriend
grocery growth guitar habit hallway hamburger hammer handle healthy highway homework
honest honey identity impossible independence individual influence injury instruction
instrument insurance intelligence interesting internet island jacket jewelry journal
journey keyboard knowledge laboratory laptop leader learning lecture lemon location
lunch manager mathematics maximum meaning mechanism meeting membership menu minimum
mirror mixture motorcycle mountain mouse movement museum mystery narrow neighborhood
normal notebook nurse ocean orange package passenger payment percentage perfect
permission personality piano plastic platform pocket poetry population positive
powerful practical president printer priority professional promise property proposal
purposeful quarter reader reality recipe refrigerator regular repair repeat reporter
restaurant safety sandwich saturday secretary sentence september shopping signal
signature situation software speaker standard statement strange strategy surprise
teacher theater Thursday ticket tomorrow tradition traffic train transportation
typical umbrella university vacation vehicle version village visitor weather weekend
welcome wheel yesterday adventure anxious apology argument balance behave belief
belonging borrow breathe calendar cheerful circumstance collect comfortable compete
complain concentrate confuse convince curious decorate decrease delicious describe
destroy disappear discover education embarrassed environment exercise expensive
favorite forward frightened generous happen imagine improve include increase invite
language message natural ordinary organize patient peaceful pleasant prefer prepare
prevent promise protect realize receive recycle refuse relax repair replace respond
return schedule search separate solve sparkle succeed suggest suppose surprise surround
telephone terrible together understand unusual whisper wonderful worry active actual
additional afraid ancient available basic beautiful blank brave broad careful certain
cheap clean clear close cold correct daily dark deep different direct double early
easy empty equal exact fair false familiar famous final fine foreign free fresh full
general glad golden heavy helpful honest huge ideal impossible legal likely loose loud
lucky narrow national native nervous official ordinary perfect personal physical plain
pleasant political powerful proud rare raw ready recent responsible rough royal rural
secret sharp silent similar smooth solid sorry southern strange strict sudden sweet
tall thick tiny traditional upper useful valuable weak western wet wooden worried
accountant architect baker barber builder cashier chef clerk designer detective
electrician engineer firefighter gardener journalist librarian mechanic musician
photographer pilot plumber scientist singer tailor translator waiter writer airport
bakery bank bookstore bridge busstop courthouse factory farm harbor highway market
museum pharmacy playground restaurant stadium subway theater tower university bakery
apricot avocado blackberry blueberry broccoli cabbage carrot cherry coconut cucumber
garlic grape grapefruit kiwi lettuce mango melon mushroom onion peach pear pepper
pineapple potato pumpkin raspberry spinach strawberry tomato watermelon ankle back
chest chin elbow eyebrow forehead heel hip lip lung muscle nail nose palm shoulder
skin stomach throat thumb toe tongue tooth wrist bronze copper iron silver steel wood
circle cube curve cylinder diamond oval rectangle sphere square triangle autumn cloudy
foggy freezing lightning rainy snowy stormy sunny thunder windy breeze drizzle forecast
galaxy moon planet rocket satellite sky solar space star telescope universe calendar
centimeter decade gallon gram kilometer liter meter minute ounce second ton week acre
billion dozen million percent quarter thousand twice zero ancient medieval modern
future past present north northeast northwest southeast southwest east west south
africa america antarctica asia europe pacific atlantic indian arctic island continent
democratic federal global local public private regional urban rural digital manual
online offline indoor outdoor internal external maximum minimum minor major positive
negative primary secondary simple complex formal informal visible hidden empty full
open closed loose tight soft hard safe dangerous quiet noisy bright dim deep shallow
fast slow early late always never often rarely sometimes usually already soon again
almost enough exactly perhaps probably really simply truly clearly mostly partly
quickly slowly carefully easily finally suddenly together apart nearby everywhere
somewhere nowhere upstairs downstairs forward backward clockwise otherwise meanwhile
however therefore although unless while where because before after during toward
against among around behind beneath beside beyond inside outside throughout within
without accept achieve act add admit advise afford agree allow answer appear apply
argue arrange arrive avoid bake become borrow cancel change clean climb collect compare
complete cook copy count cover dance deliver describe design destroy discover divide
draw dream drink drive earn encourage enjoy enter escape examine exist expect explain
feed feel fight fill find finish fit fly forget forgive freeze gain gather guess handle
hate hide hold hurry identify imagine improve inform introduce invent join jump kick
knock laugh lend lift listen lock manage measure mention mix notice obey occur pack
paint perform plan pour prefer prevent print promise publish reach refuse relax remove
rent repair repeat reply rescue rest roll save search share shout smile solve sort
spell start steal stick study succeed suffer supply swim taste teach throw touch train
trust visit vote wake warn welcome wonder yellow purple violet orange crimson scarlet
teal turquoise navy beige cream coral gold lime olive maroon pink white black brown
gray silver amber aqua indigo magenta alphabet archive browser button cursor dashboard
device download file folder format hardware icon input layout link login logout menu
network password pixel plugin profile screen server session storage stream switch
terminal upload username variable website window algorithm array boolean branch cache
class client cloud command compile component constant database debug deploy function
integer interface library loop method module object package parameter query queue
record request response route runtime schema script source string syntax template token
version virtual binary decimal fraction equation geometry algebra calculus statistic
average median total sample graph chart axis angle area volume length width height
temperature pressure speed rhythm accuracy consistency character phrase quote paragraph
punctuation number caret typing keystroke replay result leaderboard profile setting theme
`);

export const english1k = Object.freeze(
  Array.from(new Set([...english200, ...broaderWords])).slice(0, 1_000),
);
