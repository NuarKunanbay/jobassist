(function (root) {
  const FIELDS = {
    'Web development': ['JavaScript','React','HTML/CSS','Node.js','TypeScript','SQL','Git','REST API'],
    'Data analytics': ['SQL','Python','Excel','Power BI','Statistics','Tableau','A/B testing','Data cleaning'],
    'QA and testing': ['Test cases','Postman','SQL','Selenium','Bug reports','Regression testing','Git','Playwright'],
    'Marketing': ['SMM','Copywriting','Google Ads','SEO','Content planning','Canva','Analytics','Email marketing'],
    'Design': ['Figma','UI design','UX research','Prototyping','Design systems','Illustration','Typography','User testing'],
    'Project management': ['Scrum','ClickUp','Risk management','Budgeting','Roadmaps','Communication','Reporting','Jira']
  };
  const CITIES = ['Almaty','Astana','Shymkent','Karaganda'];
  const LEVELS = ['Intern','Junior','Middle'];
  const DEMO = {name:'Aigerim Demo',email:'aigerim@example.com',city:'Almaty',field:'Data analytics',level:'Junior',
    skills:['SQL','Excel','Power BI','Python'],achievement:'built a sales dashboard for a student shop and cut weekly reporting from 3 hours to 30 minutes',
    format:'any',min:200,max:600};
  const api = {FIELDS,CITIES,LEVELS,DEMO};
  if (typeof module !== 'undefined') module.exports = api; else root.JAData = api;
})(typeof window !== 'undefined' ? window : globalThis);
