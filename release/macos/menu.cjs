const {Menu} = require('electron');

module.exports = function installMacMenu() {
  // Plain Command-W belongs to the active planner tab.
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {role:'appMenu'},
    {role:'editMenu'},
    {label:'View', submenu:[{role:'togglefullscreen'}]},
    {label:'Window', role:'window', submenu:[
      {role:'minimize'}, {role:'zoom'}, {type:'separator'},
      {role:'close', accelerator:'Cmd+Shift+W'}, {role:'front'}
    ]}
  ]));
};
