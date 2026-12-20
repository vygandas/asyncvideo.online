import { Provider } from 'react-redux'
import App from './app.container'
import { store } from './state/dashboard.store'
const Dashboard = () => (
  <Provider store={store}>
    <App />
  </Provider>
)
export default Dashboard
