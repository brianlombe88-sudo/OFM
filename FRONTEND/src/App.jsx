import React from 'react'
import { Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import SellerProfile from './pages/SellerProfile'
import CommunityDirectory from './pages/CommunityDirectory'
import Marketplace from './pages/Marketplace'
import MarketPrices from './pages/MarketPrices'
import Negotiations from './pages/Negotiations'
import StorageNetwork from './pages/StorageNetwork'
import ProductDetails from './pages/ProductDetails'
import AddProduct from './pages/AddProduct'
import Cart from './pages/Cart'
import Orders from './pages/Orders'
import OrderDetailView from './pages/OrderDetailView'
import SellerDashboard from './pages/SellerDashboard'
import BuyerDashboard from './pages/BuyerDashboard'
import TransporterDashboard from './pages/TransporterDashboard'
import AdminDashboard from './pages/AdminDashboard'
import AdminControlCentre from './pages/AdminControlCentre'
import AgentDashboard from './pages/AgentDashboard'
import AdminAccountProvisioning from './pages/AdminAccountProvisioning'
import AdminAgentApprovals from './pages/AdminAgentApprovals'
import AgentInvite from './pages/AgentInvite'
import Login from './pages/Login'
import OwnerSetup from './pages/OwnerSetup'
import Register from './pages/Register'
import Nav from './components/Nav'
import RoleGate from './components/RoleGate'

export default function App() {
  return (
    <div className="app">
      <Nav />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/market" element={<Marketplace />} />
          <Route path="/market-prices" element={<MarketPrices />} />
          <Route path="/negotiations" element={<Negotiations />} />
          <Route path="/storage" element={<StorageNetwork />} />
          <Route path="/product/:id" element={<ProductDetails />} />
          <Route path="/seller/:id" element={<SellerProfile />} />
          <Route path="/community/:role" element={<CommunityDirectory />} />
          <Route path="/add-product" element={<AddProduct />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/order/:id" element={<OrderDetailView />} />
          <Route path="/seller-dashboard" element={<RoleGate allowedRoles={['farmer', 'marketeer', 'admin']}><SellerDashboard /></RoleGate>} />
          <Route path="/buyer-dashboard" element={<RoleGate allowedRoles={['buyer']}><BuyerDashboard /></RoleGate>} />
          <Route path="/transporter-dashboard" element={<RoleGate allowedRoles={['transporter']}><TransporterDashboard /></RoleGate>} />
          <Route path="/agent-dashboard" element={<RoleGate allowedRoles={['agent']}><AgentDashboard /></RoleGate>} />
          <Route path="/admin-accounts" element={<RoleGate allowedRoles={['admin']}><AdminAccountProvisioning /></RoleGate>} />
          <Route path="/admin-agent-approvals" element={<RoleGate allowedRoles={['admin']}><AdminAgentApprovals /></RoleGate>} />
          <Route path="/agent-invite/:token" element={<AgentInvite />} />
          <Route path="/admin-dashboard" element={<RoleGate allowedRoles={['admin']}><AdminDashboard /></RoleGate>} />
          <Route path="/admin-control" element={<RoleGate allowedRoles={['admin']}><AdminControlCentre /></RoleGate>} />
          <Route path="/login" element={<Login />} />
          <Route path="/owner-setup" element={<OwnerSetup />} />
          <Route path="/register" element={<Register />} />
        </Routes>
      </main>
    </div>
  )
}
