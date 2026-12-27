// Invented vacancies, used only by tests.
const j = (id,title,company,field,level,city,format,min,max,skills,about) => ({id,title,company,field,level,city,format,min,max,skills,about});
const JOBS = [
  j('J01','Junior Frontend Developer','Nomad Web Studio','Web development','Junior','Almaty','hybrid',300,450,['JavaScript','React','HTML/CSS','Git'],'build landing pages and dashboards for retail clients'),
  j('J02','React Developer','SteppeSoft','Web development','Middle','Almaty','remote',600,900,['React','TypeScript','REST API','Git'],'develop a customer portal used by logistics companies'),
  j('J03','Web Development Intern','Altyn Labs','Web development','Intern','Astana','office',150,200,['HTML/CSS','JavaScript','Git'],'help the team support an internal booking system'),
  j('J04','Node.js Developer','Kerege Cloud','Web development','Junior','Astana','remote',400,600,['Node.js','SQL','REST API','Git'],'write API services for a document platform'),
  j('J05','Full-stack Developer','Tulpar Tech','Web development','Junior','Shymkent','office',350,500,['JavaScript','Node.js','SQL','React'],'develop an ordering system for local shops'),
  j('J06','Junior Data Analyst','Qazyna Data','Data analytics','Junior','Almaty','hybrid',300,450,['SQL','Excel','Power BI','Data cleaning'],'prepare weekly sales reports for store managers'),
  j('J07','Product Analyst','Jeti App','Data analytics','Middle','Almaty','remote',550,800,['SQL','Python','A/B testing','Statistics'],'measure how new features change user behaviour'),
  j('J08','Data Analytics Intern','Samal Bank Lab','Data analytics','Intern','Astana','hybrid',150,220,['Excel','SQL','Statistics'],'check data quality in monthly reports'),
  j('J09','BI Analyst','Orda Retail','Data analytics','Junior','Karaganda','office',280,400,['Power BI','SQL','Excel','Tableau'],'build dashboards for regional managers'),
  j('J10','Junior QA Engineer','Kerege Cloud','QA and testing','Junior','Astana','remote',300,420,['Test cases','Postman','Bug reports','SQL'],'test an API and a web office for accountants'),
  j('J11','Manual QA Tester','Jeti App','QA and testing','Intern','Almaty','office',180,260,['Test cases','Bug reports','Regression testing'],'test a mobile food delivery application'),
  j('J12','QA Automation Engineer','SteppeSoft','QA and testing','Middle','Almaty','remote',600,850,['Selenium','Playwright','Git','SQL'],'create automated regression tests for a web portal'),
  j('J13','SMM Specialist','Dala Coffee','Marketing','Junior','Almaty','hybrid',220,350,['SMM','Copywriting','Canva','Content planning'],'run social media for a chain of coffee shops'),
  j('J14','Digital Marketing Intern','Bereke Media','Marketing','Intern','Almaty','office',120,180,['SMM','Copywriting','Analytics'],'support advertising campaigns for small businesses'),
  j('J15','Performance Marketer','Orda Retail','Marketing','Middle','Astana','remote',450,700,['Google Ads','Analytics','SEO','Email marketing'],'manage paid campaigns for an online shop'),
  j('J16','Content Manager','Zhana Learn','Marketing','Junior','Shymkent','remote',200,300,['Copywriting','Content planning','SEO'],'publish articles for an online education platform'),
  j('J17','Junior UI/UX Designer','Nomad Web Studio','Design','Junior','Almaty','hybrid',280,420,['Figma','UI design','Prototyping','UX research'],'design interfaces for web and mobile projects'),
  j('J18','Product Designer','Jeti App','Design','Middle','Almaty','remote',600,850,['Figma','Design systems','User testing','UX research'],'own the ordering flow of a delivery application'),
  j('J19','Graphic Design Intern','Bereke Media','Design','Intern','Astana','office',120,180,['Illustration','Typography','Figma'],'prepare visuals for advertising campaigns'),
  j('J20','Junior Project Manager','Tulpar Tech','Project management','Junior','Almaty','hybrid',300,450,['Scrum','Communication','Reporting','Jira'],'coordinate two web development teams'),
  j('J21','IT Project Coordinator','Samal Bank Lab','Project management','Intern','Astana','office',180,250,['Communication','Reporting','ClickUp'],'keep the task board and meeting notes up to date'),
  j('J22','Scrum Master','SteppeSoft','Project management','Middle','Almaty','remote',650,900,['Scrum','Risk management','Jira','Roadmaps'],'support three product teams'),
  j('J23','Delivery Manager','Kerege Cloud','Project management','Junior','Astana','remote',400,580,['Budgeting','Risk management','Roadmaps','Communication'],'plan releases of a cloud document service'),
  j('J24','Data Support Specialist','Zhana Learn','Data analytics','Intern','Shymkent','remote',160,230,['Excel','Data cleaning','SQL'],'clean course data and answer internal requests')
];
module.exports = JOBS;
