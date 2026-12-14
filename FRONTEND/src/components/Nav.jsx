import React,{useState} from 'react'
import {Link,NavLink,useNavigate} from 'react-router-dom'
import Icon from './Icon'
function getUser(){try{return JSON.parse(localStorage.getItem('fm_user')||'null')}catch{return null}}
export default function Nav(){
 const navigate=useNavigate(),[menuOpen,setMenuOpen]=useState(false)
 const token=localStorage.getItem('fm_token'),user=token?getUser():null
 const seller=['farmer','marketeer','admin'].includes(user?.role)
 const links=[{to:'/',label:'Home',icon:'home',end:true},{to:'/market',label:'Market',icon:'store'},{to:'/orders',label:'Orders',icon:'package',auth:true},{to:'/cart',label:'Cart',icon:'cart',auth:true},{to:'/seller-dashboard',label:'Sell',icon:'user',show:seller},{to:'/buyer-dashboard',label:'Buyer',icon:'users',show:user?.role==='buyer'},{to:'/transporter-dashboard',label:'Deliveries',icon:'truck',show:user?.role==='transporter'},{to:'/admin-dashboard',label:'Admin',icon:'shield',show:user?.role==='admin'}].filter(x=>(!x.auth||token)&&(x.show===undefined||x.show))
 function logout(){localStorage.removeItem('fm_token');localStorage.removeItem('fm_user');setMenuOpen(false);navigate('/')}
 return <nav className="site-nav ofm-social-nav"><div className="nav-inner">
 <Link to="/" className="brand-mark" aria-label="OFM Home"><span className="brand-symbol">ofm</span><span className="brand-name">Our Farm Market</span></Link>
 <div className="nav-links ofm-nav-group">{links.map(l=><NavLink key={l.to} to={l.to} end={l.end} title={l.label} aria-label={l.label} className={({isActive})=>'nav-icon-link'+(isActive?' active':'')}><Icon name={l.icon} size={24}/><span className="nav-icon-label">{l.label}</span></NavLink>)}</div>
 <div className="nav-actions ofm-nav-account">{token?<><Link to="/profile" title="Profile" aria-label="Profile" className="nav-icon-link"><Icon name="user-circle" size={23}/></Link><button type="button" className="nav-icon-link" title="Sign out" aria-label="Sign out" onClick={logout}><Icon name="log-out" size={22}/></button></>:<><Link to="/login" className="nav-icon-link" title="Log in" aria-label="Log in"><Icon name="user" size={22}/></Link><Link to="/register" className="nav-icon-link" title="Create account" aria-label="Create account"><Icon name="user-plus" size={22}/></Link></>}</div>
 <button type="button" className="mobile-nav-toggle" aria-label={menuOpen?'Close menu':'Open menu'} aria-expanded={menuOpen} onClick={()=>setMenuOpen(o=>!o)}><Icon name={menuOpen?'close':'menu'} size={24}/></button>
 </div>{menuOpen&&<div className="nav-mobile-panel">{links.map(l=><NavLink key={l.to} to={l.to} onClick={()=>setMenuOpen(false)} className="nav-mobile-link"><Icon name={l.icon}/>{l.label}</NavLink>)}{token?<button className="nav-mobile-link" onClick={logout}>Sign out</button>:<><Link className="nav-mobile-link" to="/login">Log in</Link><Link className="nav-mobile-link" to="/register">Join</Link></>}</div>}</nav>
}