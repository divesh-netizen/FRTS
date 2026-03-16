import { useEffect, useMemo, useState } from 'react';
import zoneGroupService from '../services/zoneGroupService';
import { showSuccess, showError } from '../services/notificationService';

const ZoneGrouping = ({
  items,
  onExit,
  onGroupCreated
}) => {
  const [selectedItems, setSelectedItems] = useState([]);
  const [groupName, setGroupName] = useState('');
  const [level, setLevel] = useState(null);
  const [loading, setLoading] = useState(false);

  const toggleSelection = (item) => {
    setSelectedItems(prev => {
      const exists = prev.find(z => z.id === item.id);
      if (exists) {
        return prev.filter(z => z.id !== item.id);
      }
      return [...prev, item];
    });
  };

  const selectedChildLevel = useMemo(() => {
    if (selectedItems.length === 0) return null;

    const levels = selectedItems.map(i => Number(i.level || 4));
    const unique = [...new Set(levels)];

    if (unique.length !== 1) return 'mixed';

    return unique[0];
  }, [selectedItems]);

  const availableLevels = useMemo(() => {
    if (!selectedChildLevel || selectedChildLevel === 'mixed') return [];

    const parentLevel = selectedChildLevel - 1;

    if (parentLevel < 1 || parentLevel > 3) return [];

    return [parentLevel];
  }, [selectedChildLevel]);

  useEffect(() => {
    if (availableLevels.length === 1) {
      setLevel(availableLevels[0]);
    } else {
      setLevel(null);
    }
  }, [availableLevels]);

  const handleCreateGroup = async () => {
    if (!groupName.trim()) {
      showError('Group name is required');
      return;
    }

    if (selectedItems.length < 1) {
      showError('Select at least one item');
      return;
    }

    if (!level) {
      showError('Invalid level selection');
      return;
    }

    if (selectedChildLevel === 'mixed') {
      showError('Cannot mix different levels in one group');
      return;
    }

    try {
      setLoading(true);

      await zoneGroupService.createNode({
        name: groupName.trim(),
        level,
        childGroupIds: selectedItems.map(i => i.id)
      });

      showSuccess('Group created successfully');

      setSelectedItems([]);
      setGroupName('');
      setLevel(null);

      onGroupCreated();
      onExit();
    } catch (error) {
      showError('Failed to create group');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="zone-grouping-overlay">
      <div className="zone-grouping-panel">
        <div className="zone-grouping-header">
          <h3>Create Hierarchical Group</h3>
          <button
            className="zone-btn zone-btn-secondary"
            onClick={onExit}
            disabled={loading}
          >
            Exit
          </button>
        </div>

        <div className="zone-grouping-body">
          <div className="zone-grouping-zones">
            <h4>Select Items</h4>

            {items.length === 0 ? (
              <div className="empty-message">
                No items available
              </div>
            ) : (
              items.map(item => {
                const selected = selectedItems.some(z => z.id === item.id);

                return (
                  <div
                    key={item.id}
                    className={`group-zone-item ${selected ? 'selected' : ''}`}
                    onClick={() => toggleSelection(item)}
                  >
                    <span className="zone-name">
                      {item.name}
                      <span className="item-level-tag">
                        L{item.level || 4}
                      </span>
                    </span>
                    {selected && <span className="check-mark">✓</span>}
                  </div>
                );
              })
            )}
          </div>

          <div className="zone-grouping-form">
            <h4>Group Information</h4>

            <div className="form-field">
              <label>Group Name</label>
              <input
                type="text"
                value={groupName}
                placeholder="Enter group name"
                onChange={(e) => setGroupName(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="form-field">
              <label>Available Level</label>

              {selectedChildLevel === 'mixed' && (
                <div className="level-warning">
                  Mixed levels selected — cannot create group
                </div>
              )}

              {availableLevels.length === 0 && selectedChildLevel !== 'mixed' && (
                <div className="level-warning">
                  No valid parent level available
                </div>
              )}

              {availableLevels.length === 1 && (
                <select
                  value={level || ''}
                  onChange={(e) => setLevel(Number(e.target.value))}
                  disabled={loading}
                >
                  <option value={availableLevels[0]}>
                    Level {availableLevels[0]}
                  </option>
                </select>
              )}
            </div>

            <button
              className="zone-btn zone-btn-primary"
              onClick={handleCreateGroup}
              disabled={loading || !level}
            >
              Create Group ({selectedItems.length})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ZoneGrouping;